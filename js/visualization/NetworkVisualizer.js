import { BusNetworkGraph } from "../graph/BusNetworkGraph.js";
import { getBlockedResources } from "../graph/incidents.js";

const CATEGORY_COLORS = {
  standard: { fill: "#2563eb", stroke: "#1d4ed8", label: "Standard" },
  hub: { fill: "#ea580c", stroke: "#c2410c", label: "Hub" },
  terminus: { fill: "#059669", stroke: "#047857", label: "Terminus" },
};

const DEFAULT_COLOR = CATEGORY_COLORS.standard;

function isEdgeOnPath(from, to, path) {
  for (let index = 0; index < path.length - 1; index += 1) {
    const a = path[index];
    const b = path[index + 1];
    if ((a === from && b === to) || (a === to && b === from)) {
      return true;
    }
  }
  return false;
}

export class NetworkVisualizer {
  constructor(container) {
    this.container = container;
    this.positions = new Map();
    this.stations = [];
    this.routes = [];
    this.scale = 1;
    this.translateX = 0;
    this.translateY = 0;
    this.isPanning = false;
    this.panStart = { x: 0, y: 0 };
    this.draggedNode = null;
    this.hasInitialFit = false;
    this.layoutSignature = "";
    this.traversalHighlight = null;
    this.pathHighlight = null;
    this.blockedStations = new Set();
    this.blockedRoutes = new Set();

    this.#buildDom();
    this.#bindEvents();
  }

  render(graph, options = {}) {
    this.traversalHighlight = options.traversal ?? null;
    this.pathHighlight = options.path ?? null;
    this.pathVariant = options.path?.variant ?? "route";
    const blocked = getBlockedResources(options.incidents ?? []);
    this.blockedStations = blocked.blockedStations;
    this.blockedRoutes = blocked.blockedRoutes;
    this.stations = [...graph.stations.values()];
    this.routes = graph.getRoutes();

    if (this.stations.length === 0) {
      this.#setViewMode(false);
      this.hasInitialFit = false;
      this.layoutSignature = "";
      this.positions.clear();
      return;
    }

    this.#setViewMode(true);

    const signature = this.#computeSignature();
    const topologyChanged = signature !== this.layoutSignature;
    this.layoutSignature = signature;

    this.#ensurePositions();
    if (topologyChanged) {
      this.#runLayout();
      this.hasInitialFit = false;
    }

    this.#redraw();

    if (!this.hasInitialFit) {
      requestAnimationFrame(() => {
        this.fitToView();
        this.hasInitialFit = true;
      });
    }
  }

  zoomIn() {
    this.#setScale(this.scale * 1.2);
  }

  zoomOut() {
    this.#setScale(this.scale / 1.2);
  }

  resetView() {
    this.scale = 1;
    this.translateX = 0;
    this.translateY = 0;
    this.#updateTransform();
  }

  fitToView() {
    const points = [...this.positions.values()];
    if (points.length === 0) {
      return;
    }

    const padding = 70;
    const xs = points.map((p) => p.x);
    const ys = points.map((p) => p.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);

    const graphWidth = Math.max(maxX - minX, 1);
    const graphHeight = Math.max(maxY - minY, 1);
    const rect = this.svg.getBoundingClientRect();

    const scaleX = (rect.width - padding * 2) / graphWidth;
    const scaleY = (rect.height - padding * 2) / graphHeight;
    this.scale = Math.min(scaleX, scaleY, 2);

    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;
    this.translateX = rect.width / 2 - centerX * this.scale;
    this.translateY = rect.height / 2 - centerY * this.scale;
    this.#updateTransform();
  }

  #buildDom() {
    this.container.innerHTML = "";

    this.panel = document.createElement("div");
    this.panel.className = "graph-panel";

    this.emptyState = document.createElement("p");
    this.emptyState.className = "graph-empty-state";
    this.emptyState.textContent = "Ajoutez des stations ou chargez un exemple pour afficher le graphe.";

    this.wrapper = document.createElement("div");
    this.wrapper.className = "graph-wrapper";
    this.wrapper.hidden = true;

    this.toolbar = document.createElement("div");
    this.toolbar.className = "graph-toolbar";
    this.toolbar.innerHTML = `
      <button type="button" data-zoom="in" title="Zoom avant">+</button>
      <button type="button" data-zoom="out" title="Zoom arrière">−</button>
      <button type="button" data-zoom="reset" title="Réinitialiser">⟲</button>
      <button type="button" data-zoom="fit" title="Ajuster à l'écran">⤢</button>
      <span class="graph-zoom-level">100%</span>
    `;

    this.svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    this.svg.setAttribute("class", "network-graph");
    this.svg.setAttribute("role", "img");
    this.svg.setAttribute("aria-label", "Visualisation du réseau de bus");

    this.viewport = document.createElementNS("http://www.w3.org/2000/svg", "g");
    this.edgesLayer = document.createElementNS("http://www.w3.org/2000/svg", "g");
    this.nodesLayer = document.createElementNS("http://www.w3.org/2000/svg", "g");

    this.viewport.append(this.edgesLayer, this.nodesLayer);
    this.svg.appendChild(this.viewport);

    this.legend = document.createElement("div");
    this.legend.className = "graph-legend";

    this.wrapper.append(this.toolbar, this.svg, this.legend);
    this.panel.append(this.emptyState, this.wrapper);
    this.container.appendChild(this.panel);

    this.zoomLabel = this.toolbar.querySelector(".graph-zoom-level");

    this.toolbar.querySelector('[data-zoom="in"]').addEventListener("click", () => this.zoomIn());
    this.toolbar.querySelector('[data-zoom="out"]').addEventListener("click", () => this.zoomOut());
    this.toolbar.querySelector('[data-zoom="reset"]').addEventListener("click", () => this.resetView());
    this.toolbar.querySelector('[data-zoom="fit"]').addEventListener("click", () => this.fitToView());
  }

  #setViewMode(hasGraph) {
    this.panel.classList.toggle("graph-panel--active", hasGraph);
    this.emptyState.hidden = hasGraph;
    this.wrapper.hidden = !hasGraph;
  }

  #bindEvents() {
    this.svg.addEventListener("wheel", (event) => {
      event.preventDefault();
      const factor = event.deltaY < 0 ? 1.1 : 1 / 1.1;
      const rect = this.svg.getBoundingClientRect();
      this.#zoomAt(factor, event.clientX - rect.left, event.clientY - rect.top);
    });

    this.svg.addEventListener("pointerdown", (event) => {
      const node = event.target.closest("[data-node]");
      if (node) {
        this.draggedNode = node.dataset.node;
        node.style.cursor = "grabbing";
        this.svg.setPointerCapture(event.pointerId);
        return;
      }

      this.isPanning = true;
      this.panStart = { x: event.clientX - this.translateX, y: event.clientY - this.translateY };
      this.svg.setPointerCapture(event.pointerId);
    });

    this.svg.addEventListener("pointermove", (event) => {
      if (this.draggedNode) {
        this.positions.set(this.draggedNode, this.#clientToGraph(event.clientX, event.clientY));
        this.#redraw();
        return;
      }

      if (this.isPanning) {
        this.translateX = event.clientX - this.panStart.x;
        this.translateY = event.clientY - this.panStart.y;
        this.#updateTransform();
      }
    });

    const endInteraction = (event) => {
      if (this.draggedNode) {
        const node = this.nodesLayer.querySelector(`[data-node="${this.draggedNode}"]`);
        if (node) {
          node.style.cursor = "grab";
        }
      }
      this.isPanning = false;
      this.draggedNode = null;
      if (event?.pointerId !== undefined) {
        try {
          this.svg.releasePointerCapture(event.pointerId);
        } catch {
          // Ignore if capture was already released.
        }
      }
    };

    this.svg.addEventListener("pointerup", endInteraction);
    this.svg.addEventListener("pointercancel", endInteraction);
  }

  #computeSignature() {
    const stationNames = this.stations.map((s) => s.name).sort().join("|");
    const routeKeys = this.routes
      .map((r) => `${r.from}-${r.to}-${r.distance}`)
      .sort()
      .join("|");
    return `${stationNames}::${routeKeys}`;
  }

  #ensurePositions() {
    const names = new Set(this.stations.map((s) => s.name));

    for (const name of [...this.positions.keys()]) {
      if (!names.has(name)) {
        this.positions.delete(name);
      }
    }

    const rect = this.svg.getBoundingClientRect();
    const cx = rect.width / 2 || 300;
    const cy = rect.height / 2 || 220;
    const radius = Math.min(cx, cy) * 0.55;

    this.stations.forEach((station, index) => {
      if (this.positions.has(station.name)) {
        return;
      }

      const angle = (index / this.stations.length) * Math.PI * 2 - Math.PI / 2;
      this.positions.set(station.name, {
        x: cx + Math.cos(angle) * radius,
        y: cy + Math.sin(angle) * radius,
      });
    });

    if (this.routes.length === 0 && this.stations.length === 1) {
      this.positions.set(this.stations[0].name, { x: cx, y: cy });
    }
  }

  #runLayout(iterations = 80) {
    if (this.stations.length <= 1 || this.routes.length === 0) {
      return;
    }

    const nodes = this.stations.map((s) => ({
      name: s.name,
      ...this.positions.get(s.name),
    }));

    const nodeIndex = new Map(nodes.map((n, i) => [n.name, i]));
    const idealLength = 130;

    for (let step = 0; step < iterations; step += 1) {
      for (let i = 0; i < nodes.length; i += 1) {
        for (let j = i + 1; j < nodes.length; j += 1) {
          const dx = nodes[j].x - nodes[i].x;
          const dy = nodes[j].y - nodes[i].y;
          const dist = Math.hypot(dx, dy) || 0.01;
          const force = 9000 / (dist * dist);
          const fx = (dx / dist) * force;
          const fy = (dy / dist) * force;
          nodes[i].x -= fx;
          nodes[i].y -= fy;
          nodes[j].x += fx;
          nodes[j].y += fy;
        }
      }

      for (const route of this.routes) {
        const i = nodeIndex.get(route.from);
        const j = nodeIndex.get(route.to);
        if (i === undefined || j === undefined) {
          continue;
        }

        const dx = nodes[j].x - nodes[i].x;
        const dy = nodes[j].y - nodes[i].y;
        const dist = Math.hypot(dx, dy) || 0.01;
        const force = (dist - idealLength) * 0.05;
        const fx = (dx / dist) * force;
        const fy = (dy / dist) * force;
        nodes[i].x += fx;
        nodes[i].y += fy;
        nodes[j].x -= fx;
        nodes[j].y -= fy;
      }
    }

    for (const node of nodes) {
      this.positions.set(node.name, { x: node.x, y: node.y });
    }
  }

  #redraw() {
    this.#drawEdges();
    this.#drawNodes();
    this.#renderLegend();
  }

  #drawEdges() {
    this.edgesLayer.innerHTML = "";
    const path = this.pathHighlight?.path ?? [];

    const sortedRoutes = [...this.routes].sort((routeA, routeB) => {
      const aOnPath = isEdgeOnPath(routeA.from, routeA.to, path) ? 1 : 0;
      const bOnPath = isEdgeOnPath(routeB.from, routeB.to, path) ? 1 : 0;
      return aOnPath - bOnPath;
    });

    for (const route of sortedRoutes) {
      const from = this.positions.get(route.from);
      const to = this.positions.get(route.to);
      if (!from || !to) {
        continue;
      }

      const routeKey = BusNetworkGraph.edgeKey(route.from, route.to);
      const isBlocked = this.blockedRoutes.has(routeKey);
      const onPath = !isBlocked && isEdgeOnPath(route.from, route.to, path);
      const isTourPath = onPath && this.pathVariant === "tour";

      let edgeClass = "graph-edge";
      if (isBlocked) {
        edgeClass += " graph-edge-blocked";
      } else if (onPath) {
        edgeClass += isTourPath ? " graph-edge-tour" : " graph-edge-path";
      }

      const group = document.createElementNS("http://www.w3.org/2000/svg", "g");
      group.setAttribute("class", edgeClass);

      const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
      line.setAttribute("x1", from.x);
      line.setAttribute("y1", from.y);
      line.setAttribute("x2", to.x);
      line.setAttribute("y2", to.y);
      if (isBlocked) {
        line.setAttribute("stroke-dasharray", "8 6");
      }

      const midX = (from.x + to.x) / 2;
      const midY = (from.y + to.y) / 2;

      const labelBg = document.createElementNS("http://www.w3.org/2000/svg", "rect");
      labelBg.setAttribute(
        "class",
        isBlocked
          ? "edge-label-bg edge-label-bg-blocked"
          : isTourPath
            ? "edge-label-bg edge-label-bg-tour"
            : onPath
              ? "edge-label-bg edge-label-bg-path"
              : "edge-label-bg",
      );
      labelBg.setAttribute("x", midX - 22);
      labelBg.setAttribute("y", midY - 11);
      labelBg.setAttribute("width", 44);
      labelBg.setAttribute("height", 22);
      labelBg.setAttribute("rx", 6);

      const label = document.createElementNS("http://www.w3.org/2000/svg", "text");
      label.setAttribute(
        "class",
        isBlocked
          ? "edge-label edge-label-blocked"
          : isTourPath
            ? "edge-label edge-label-tour"
            : onPath
              ? "edge-label edge-label-path"
              : "edge-label",
      );
      label.setAttribute("x", midX);
      label.setAttribute("y", midY + 4);
      label.setAttribute("text-anchor", "middle");
      label.textContent = isBlocked ? "Bloqué" : `${route.distance} km`;

      group.append(line, labelBg, label);
      this.edgesLayer.appendChild(group);
    }
  }

  #drawNodes() {
    this.nodesLayer.innerHTML = "";

    for (const station of this.stations) {
      const pos = this.positions.get(station.name);
      if (!pos) {
        continue;
      }

      const colors = CATEGORY_COLORS[station.category] ?? DEFAULT_COLOR;
      const isBlocked = this.blockedStations.has(station.name);
      const visitIndex = this.traversalHighlight?.order.indexOf(station.name) ?? -1;
      const isTraversalHighlighted = visitIndex >= 0 && !this.pathHighlight && !isBlocked;
      const isOnPath = !isBlocked && (this.pathHighlight?.path.includes(station.name) ?? false);
      const isTourPath = isOnPath && this.pathVariant === "tour";

      const group = document.createElementNS("http://www.w3.org/2000/svg", "g");
      group.setAttribute(
        "class",
        isBlocked
          ? "graph-node graph-node-blocked"
          : isOnPath
            ? isTourPath
              ? "graph-node graph-node-tour"
              : "graph-node graph-node-path"
            : isTraversalHighlighted
              ? "graph-node graph-node-visited"
              : "graph-node",
      );
      group.setAttribute("data-node", station.name);
      group.style.cursor = isBlocked ? "not-allowed" : "grab";

      const circle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      circle.setAttribute("cx", pos.x);
      circle.setAttribute("cy", pos.y);
      circle.setAttribute("r", isOnPath ? 24 : 22);
      circle.setAttribute("fill", isBlocked ? "#94a3b8" : colors.fill);
      circle.setAttribute(
        "stroke",
        isBlocked
          ? "#64748b"
          : isTourPath
            ? "#059669"
            : isOnPath
              ? "#dc2626"
              : isTraversalHighlighted
                ? "#9333ea"
                : colors.stroke,
      );
      circle.setAttribute("stroke-width", isBlocked ? "4" : isOnPath || isTraversalHighlighted ? "5" : "3");
      if (isBlocked) {
        circle.setAttribute("stroke-dasharray", "5 4");
      }

      const text = document.createElementNS("http://www.w3.org/2000/svg", "text");
      text.setAttribute("x", pos.x);
      text.setAttribute("y", pos.y + 5);
      text.setAttribute("text-anchor", "middle");
      text.setAttribute("class", "node-label");
      text.textContent = station.name;

      group.append(circle, text);

      if (isTraversalHighlighted) {
        const badge = document.createElementNS("http://www.w3.org/2000/svg", "g");
        badge.setAttribute("class", "visit-order-badge");

        const badgeCircle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
        badgeCircle.setAttribute("cx", pos.x + 18);
        badgeCircle.setAttribute("cy", pos.y - 18);
        badgeCircle.setAttribute("r", 11);

        const badgeText = document.createElementNS("http://www.w3.org/2000/svg", "text");
        badgeText.setAttribute("x", pos.x + 18);
        badgeText.setAttribute("y", pos.y - 14);
        badgeText.setAttribute("text-anchor", "middle");
        badgeText.setAttribute("class", "visit-order-label");
        badgeText.textContent = String(visitIndex + 1);

        badge.append(badgeCircle, badgeText);
        group.appendChild(badge);
      }

      this.nodesLayer.appendChild(group);
    }
  }

  clearTraversalHighlight() {
    this.traversalHighlight = null;
    this.#drawNodes();
  }

  #renderLegend() {
    const usedCategories = [...new Set(this.stations.map((s) => s.category))];
    this.legend.innerHTML = usedCategories
      .map((category) => {
        const colors = CATEGORY_COLORS[category] ?? DEFAULT_COLOR;
        return `
          <span class="legend-item">
            <span class="legend-dot" style="background:${colors.fill}"></span>
            ${colors.label}
          </span>
        `;
      })
      .join("");
  }

  #setScale(nextScale) {
    const rect = this.svg.getBoundingClientRect();
    this.#zoomAt(nextScale / this.scale, rect.width / 2, rect.height / 2);
  }

  #zoomAt(factor, anchorX, anchorY) {
    const newScale = Math.min(Math.max(this.scale * factor, 0.25), 4);
    const scaleRatio = newScale / this.scale;

    this.translateX = anchorX - (anchorX - this.translateX) * scaleRatio;
    this.translateY = anchorY - (anchorY - this.translateY) * scaleRatio;
    this.scale = newScale;
    this.#updateTransform();
  }

  #clientToGraph(clientX, clientY) {
    const rect = this.svg.getBoundingClientRect();
    return {
      x: (clientX - rect.left - this.translateX) / this.scale,
      y: (clientY - rect.top - this.translateY) / this.scale,
    };
  }

  #updateTransform() {
    this.viewport.setAttribute(
      "transform",
      `translate(${this.translateX}, ${this.translateY}) scale(${this.scale})`,
    );
    this.zoomLabel.textContent = `${Math.round(this.scale * 100)}%`;
  }
}
