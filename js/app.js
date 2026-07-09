// SmartBusGraph — branchement UI ↔ modules graphe / visualisation
import { BusNetworkGraph } from "./graph/BusNetworkGraph.js";
import { graphFromCsv, graphToCsv } from "./graph/csv.js";
import { bfs, dfs, formatVisitSequence } from "./graph/traversal.js";
import {
  bellmanFord,
  dijkstra,
  formatPath,
  formatTravelTime,
} from "./graph/pathfinding.js";
import { optimizeTour } from "./graph/tourOptimization.js";
import { NetworkVisualizer } from "./visualization/NetworkVisualizer.js";
import {
  IncidentManager,
  applyIncidentsToGraph,
  describeIncident,
} from "./graph/incidents.js";
import { EXAMPLE_NETWORK_CSV, EXAMPLE_STATION_CATEGORIES } from "./data/example-network.js";
import { computeNetworkAnalytics } from "./graph/analytics.js";
import { renderCentralityCharts } from "./visualization/CentralityCharts.js";

const graph = new BusNetworkGraph();
const incidentManager = new IncidentManager();
const visualizer = new NetworkVisualizer(document.getElementById("network-graph-container"));

let traversalResult = null;
let routingResult = null;
let lastRoutingMode = null;
let tourResult = null;

const stationCountEl = document.getElementById("station-count");
const routeCountEl = document.getElementById("route-count");
const stationsListEl = document.getElementById("stations-list");
const routesListEl = document.getElementById("routes-list");
const stationsEmptyEl = document.getElementById("stations-empty");
const routesEmptyEl = document.getElementById("routes-empty");
const routeFromEl = document.getElementById("route-from");
const routeToEl = document.getElementById("route-to");
const statusMessageEl = document.getElementById("status-message");
const traversalStartEl = document.getElementById("traversal-start");
const traversalResultEl = document.getElementById("traversal-result");
const traversalSequenceEl = document.getElementById("traversal-sequence");
const traversalStepsEl = document.getElementById("traversal-steps");
const traversalStatusEl = document.getElementById("traversal-status");
const pathFromEl = document.getElementById("path-from");
const pathToEl = document.getElementById("path-to");
const routingResultEl = document.getElementById("routing-result");
const routingSummaryEl = document.getElementById("routing-summary");
const routingComparisonEl = document.getElementById("routing-comparison");
const routingStatusEl = document.getElementById("routing-status");
const incidentCountEl = document.getElementById("incident-count");
const incidentTypeEl = document.getElementById("incident-type");
const incidentRouteEl = document.getElementById("incident-route");
const incidentStationEl = document.getElementById("incident-station");
const incidentRouteFieldEl = document.getElementById("incident-route-field");
const incidentStationFieldEl = document.getElementById("incident-station-field");
const incidentsListEl = document.getElementById("incidents-list");
const incidentsEmptyEl = document.getElementById("incidents-empty");
const incidentStatusEl = document.getElementById("incident-status");
const tourStartEl = document.getElementById("tour-start");
const tourStationsEl = document.getElementById("tour-stations");
const tourResultEl = document.getElementById("tour-result");
const tourBeforeOrderEl = document.getElementById("tour-before-order");
const tourBeforeDistanceEl = document.getElementById("tour-before-distance");
const tourAfterOrderEl = document.getElementById("tour-after-order");
const tourAfterDistanceEl = document.getElementById("tour-after-distance");
const tourSavingsEl = document.getElementById("tour-savings");
const tourStatusEl = document.getElementById("tour-status");
const dashboardEmptyEl = document.getElementById("dashboard-empty");
const dashboardContentEl = document.getElementById("dashboard-content");
const dashStationsEl = document.getElementById("dash-stations");
const dashRoutesEl = document.getElementById("dash-routes");
const dashDegreeEl = document.getElementById("dash-degree");
const dashTimeEl = document.getElementById("dash-time");
const dashDistanceEl = document.getElementById("dash-distance");
const dashPairsEl = document.getElementById("dash-pairs");
const dashCentralStationEl = document.getElementById("dash-central-station");
const dashCentralScoreEl = document.getElementById("dash-central-score");
const dashCriticalStationEl = document.getElementById("dash-critical-station");
const dashCriticalScoreEl = document.getElementById("dash-critical-score");
const dashAccessibleStationEl = document.getElementById("dash-accessible-station");
const dashAccessibleScoreEl = document.getElementById("dash-accessible-score");
const dashboardTableBodyEl = document.getElementById("dashboard-table-body");
const centralityChartsEl = document.getElementById("centrality-charts");
const centralityEmptyEl = document.getElementById("centrality-empty");

document.getElementById("add-station-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const name = form.name.value;
  const category = form.category.value;

  try {
    graph.addStation(name, category);
    form.reset();
    setStatus(`Station « ${name.trim()} » ajoutée.`, "success");
    render();
  } catch (error) {
    setStatus(error.message, "error");
  }
});

document.getElementById("add-route-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.currentTarget;

  try {
    graph.addRoute(form.from.value, form.to.value, form.distance.value);
    form.distance.value = "";
    setStatus("Route créée.", "success");
    render();
  } catch (error) {
    setStatus(error.message, "error");
  }
});

document.getElementById("import-csv-btn").addEventListener("click", () => {
  document.getElementById("csv-import-input").click();
});

document.getElementById("csv-import-input").addEventListener("change", async (event) => {
  const file = event.target.files?.[0];
  event.target.value = "";

  if (!file) {
    return;
  }

  try {
    const csvText = await file.text();
    const importedGraph = graphFromCsv(csvText);
    importGraph(importedGraph);
    setStatus(`Réseau importé depuis « ${file.name} ».`, "success");
    render();
  } catch (error) {
    setStatus(error.message, "error");
  }
});

document.getElementById("export-csv-btn").addEventListener("click", () => {
  try {
    if (graph.getRoutes().length === 0) {
      throw new Error("Impossible d'exporter : le réseau ne contient aucune route.");
    }

    const csvContent = graphToCsv(graph);
    downloadTextFile("smartbusgraph-reseau.csv", csvContent, "text/csv");
    setStatus("Export CSV téléchargé.", "success");
  } catch (error) {
    setStatus(error.message, "error");
  }
});

document.getElementById("load-sample-btn").addEventListener("click", () => {
  try {
    const importedGraph = graphFromCsv(EXAMPLE_NETWORK_CSV);
    importGraph(importedGraph, EXAMPLE_STATION_CATEGORIES);

    setStatus("Exemple de réseau chargé.", "success");
    render();
    document.getElementById("network-graph-container").scrollIntoView({ behavior: "smooth", block: "nearest" });
  } catch (error) {
    setStatus(error.message, "error");
  }
});

document.getElementById("run-bfs-btn").addEventListener("click", () => runTraversal("bfs"));
document.getElementById("run-dfs-btn").addEventListener("click", () => runTraversal("dfs"));
document.getElementById("clear-traversal-btn").addEventListener("click", () => {
  traversalResult = null;
  renderTraversalResult();
  render({ resetTraversal: false, resetRouting: false });
  setTraversalStatus("Parcours effacé.");
});

document.getElementById("run-dijkstra-btn").addEventListener("click", () => runRouting("dijkstra"));
document.getElementById("run-bellman-btn").addEventListener("click", () => runRouting("bellman-ford"));
document.getElementById("compare-path-btn").addEventListener("click", () => compareRouting());
document.getElementById("clear-path-btn").addEventListener("click", () => {
  routingResult = null;
  lastRoutingMode = null;
  renderRoutingResult();
  render({ resetTraversal: false, resetRouting: false });
  setRoutingStatus("Itinéraire effacé.");
});

document.getElementById("incident-form").addEventListener("submit", (event) => {
  event.preventDefault();
  try {
    const type = incidentTypeEl.value;
    const payload =
      type === "station_unavailable"
        ? { type, station: incidentStationEl.value }
        : {
            type,
            routeFrom: incidentRouteEl.value.split("::")[0],
            routeTo: incidentRouteEl.value.split("::")[1],
          };

    incidentManager.add(payload);
    setIncidentStatus("Incident signalé — recalcul de l'itinéraire en cours…", "success");
    handleIncidentChange();
  } catch (error) {
    setIncidentStatus(error.message, "error");
  }
});

document.getElementById("clear-incidents-btn").addEventListener("click", () => {
  incidentManager.clear();
  setIncidentStatus("Tous les incidents ont été levés.", "success");
  handleIncidentChange();
});

incidentTypeEl.addEventListener("change", updateIncidentFormFields);

document.getElementById("tour-form").addEventListener("submit", (event) => {
  event.preventDefault();
  runTourOptimization();
});

document.getElementById("clear-tour-btn").addEventListener("click", () => {
  tourResult = null;
  renderTourResult();
  render({ resetTraversal: false, resetRouting: false, resetTour: false });
  setTourStatus("Tournée effacée.");
});

function importGraph(importedGraph, categories = {}) {
  graph.clear();
  incidentManager.clear();
  lastRoutingMode = null;
  tourResult = null;

  for (const station of importedGraph.stations.values()) {
    const category = categories[station.name] ?? station.category ?? "standard";
    graph.addStation(station.name, category);
  }
  for (const route of importedGraph.getRoutes()) {
    graph.addRoute(route.from, route.to, route.distance);
  }
}

function getEffectiveGraph() {
  return applyIncidentsToGraph(graph, incidentManager.getAll());
}

function handleIncidentChange() {
  recalculateRouteIfActive(true);
  recalculateTourIfActive();
  render({ resetTraversal: false, resetRouting: false, resetTour: false });
}

function recalculateTourIfActive() {
  if (!tourResult) {
    return;
  }

  try {
    const start = tourStartEl.value;
    const selected = getSelectedTourStations(start);
    tourResult = optimizeTour(getEffectiveGraph(), start, selected);
    renderTourResult();
    setTourStatus("Tournée recalculée suite à la modification du réseau.", "success");
  } catch (error) {
    tourResult = null;
    renderTourResult();
    setTourStatus(`Tournée impossible avec les contraintes actuelles : ${error.message}`, "error");
  }
}

function getSelectedTourStations(start) {
  const checked = [...tourStationsEl.querySelectorAll('input[type="checkbox"]:checked')].map(
    (input) => input.value,
  );

  if (!checked.includes(start)) {
    checked.unshift(start);
  }

  return checked;
}

function runTourOptimization() {
  try {
    const start = tourStartEl.value;
    const selected = getSelectedTourStations(start);
    tourResult = optimizeTour(getEffectiveGraph(), start, selected);

    routingResult = null;
    lastRoutingMode = null;
    traversalResult = null;
    renderRoutingResult();
    renderTraversalResult();

    renderTourResult();
    render({ resetTraversal: false, resetRouting: false, resetTour: false });
    setTourStatus("Tournée optimisée.", "success");
  } catch (error) {
    setTourStatus(error.message, "error");
  }
}

function renderTourResult() {
  if (!tourResult) {
    tourResultEl.hidden = true;
    return;
  }

  const { before, after, savings, savingsPercent } = tourResult;

  tourResultEl.hidden = false;
  tourBeforeOrderEl.textContent = formatPath(before.order);
  tourBeforeDistanceEl.textContent = `${before.totalDistance} km — ${formatTravelTime(before.estimatedTimeMinutes)}`;
  tourAfterOrderEl.textContent = formatPath(after.order);
  tourAfterDistanceEl.textContent = `${after.totalDistance} km — ${formatTravelTime(after.estimatedTimeMinutes)}`;

  if (savings > 0) {
    tourSavingsEl.textContent = `Gain : ${savings} km économisés (${savingsPercent} % de réduction)`;
  } else if (savings < 0) {
    tourSavingsEl.textContent = `L'ordre alphabétique était déjà plus court de ${Math.abs(savings)} km.`;
  } else {
    tourSavingsEl.textContent = "Les deux ordres produisent la même distance totale.";
  }
}

function setTourStatus(message, type = "") {
  tourStatusEl.textContent = message;
  tourStatusEl.className = type ? `status ${type}` : "status";
}

function recalculateRouteIfActive(fromIncident = false) {
  if (!lastRoutingMode || !pathFromEl.value || !pathToEl.value) {
    renderIncidentsList();
    return;
  }

  const previousPath = routingResult?.primary?.path ?? null;
  const previousDistance = routingResult?.primary?.distance ?? null;

  try {
    const effectiveGraph = getEffectiveGraph();
    const from = pathFromEl.value;
    const to = pathToEl.value;

    if (lastRoutingMode === "compare") {
      const dijkstraResult = dijkstra(effectiveGraph, from, to);
      const bellmanResult = bellmanFord(effectiveGraph, from, to);
      routingResult = {
        highlight: { path: dijkstraResult.path, algorithm: "comparison" },
        primary: dijkstraResult,
        comparison: bellmanResult,
        recalculated: fromIncident,
        previousPath,
        previousDistance,
      };
    } else {
      const result =
        lastRoutingMode === "dijkstra"
          ? dijkstra(effectiveGraph, from, to)
          : bellmanFord(effectiveGraph, from, to);

      routingResult = {
        highlight: { path: result.path, algorithm: result.algorithm },
        primary: result,
        comparison: null,
        recalculated: fromIncident,
        previousPath,
        previousDistance,
      };
    }

    renderRoutingResult();

    if (fromIncident) {
      const pathChanged = previousPath?.join("→") !== routingResult.primary.path.join("→");
      setRoutingStatus(
        pathChanged
          ? "Itinéraire recalculé : nouvelle route proposée suite à l'incident."
          : "Itinéraire recalculé : la route optimale reste identique.",
        "success",
      );
    }
  } catch (error) {
    routingResult = null;
    renderRoutingResult();
    if (fromIncident) {
      setRoutingStatus(`Aucun itinéraire disponible avec les contraintes actuelles : ${error.message}`, "error");
    }
  }

  renderIncidentsList();
}

function render(options = {}) {
  const resetTraversal = options.resetTraversal !== false;
  const resetRouting = options.resetRouting !== false;
  const resetTour = options.resetTour !== false;

  if (resetTraversal) {
    traversalResult = null;
    renderTraversalResult();
  }
  if (resetRouting) {
    routingResult = null;
    lastRoutingMode = null;
    renderRoutingResult();
  }
  if (resetTour) {
    tourResult = null;
    renderTourResult();
  }

  renderSummary();
  renderStationSelects();
  renderTourStationCheckboxes();
  renderIncidentsList();
  renderStationsList();
  renderRoutesList();
  renderDashboard();

  const pathHighlight = tourResult
    ? { path: tourResult.after.fullPath, variant: "tour" }
    : routingResult?.highlight
      ? { path: routingResult.highlight.path, variant: "route" }
      : null;

  visualizer.render(graph, {
    traversal: traversalResult,
    path: pathHighlight,
    incidents: incidentManager.getAll(),
  });
}

function runRouting(algorithm) {
  try {
    const from = pathFromEl.value;
    const to = pathToEl.value;
    const effectiveGraph = getEffectiveGraph();
    const result = algorithm === "dijkstra" ? dijkstra(effectiveGraph, from, to) : bellmanFord(effectiveGraph, from, to);

    lastRoutingMode = algorithm;
    tourResult = null;
    renderTourResult();
    traversalResult = null;
    renderTraversalResult();

    routingResult = {
      highlight: { path: result.path, algorithm: result.algorithm },
      primary: result,
      comparison: null,
      recalculated: false,
      previousPath: null,
      previousDistance: null,
    };

    renderRoutingResult();
    render({ resetTraversal: false, resetRouting: false });
    setRoutingStatus(`Itinéraire ${result.algorithm === "dijkstra" ? "Dijkstra" : "Bellman-Ford"} calculé.`, "success");
  } catch (error) {
    setRoutingStatus(error.message, "error");
  }
}

function compareRouting() {
  try {
    const from = pathFromEl.value;
    const to = pathToEl.value;
    const effectiveGraph = getEffectiveGraph();
    const dijkstraResult = dijkstra(effectiveGraph, from, to);
    const bellmanResult = bellmanFord(effectiveGraph, from, to);

    lastRoutingMode = "compare";
    tourResult = null;
    renderTourResult();
    traversalResult = null;
    renderTraversalResult();

    routingResult = {
      highlight: { path: dijkstraResult.path, algorithm: "comparison" },
      primary: dijkstraResult,
      comparison: bellmanResult,
      recalculated: false,
      previousPath: null,
      previousDistance: null,
    };

    renderRoutingResult();
    render({ resetTraversal: false, resetRouting: false });

    const samePath = dijkstraResult.path.join("→") === bellmanResult.path.join("→");
    const sameDistance = dijkstraResult.distance === bellmanResult.distance;
    setRoutingStatus(
      samePath && sameDistance
        ? "Les deux algorithmes produisent le même itinéraire optimal."
        : "Comparaison terminée — vérifiez les résultats ci-dessous.",
      "success",
    );
  } catch (error) {
    setRoutingStatus(error.message, "error");
  }
}

function renderRoutingResult() {
  if (!routingResult) {
    routingResultEl.hidden = true;
    routingSummaryEl.textContent = "";
    routingComparisonEl.hidden = true;
    routingComparisonEl.innerHTML = "";
    return;
  }

  const { primary, comparison } = routingResult;
  const algorithmLabel = primary.algorithm === "dijkstra" ? "Dijkstra" : "Bellman-Ford";

  routingResultEl.hidden = false;

  let rerouteNotice = "";
  if (routingResult.recalculated && routingResult.previousPath) {
    const pathChanged = routingResult.previousPath.join("→") !== primary.path.join("→");
    if (pathChanged) {
      rerouteNotice = `
        <div class="routing-reroute-notice">
          Itinéraire modifié suite à un incident.<br />
          Ancien : ${formatPath(routingResult.previousPath)} (${routingResult.previousDistance} km)<br />
          Nouveau : ${formatPath(primary.path)} (${primary.distance} km)
        </div>
      `;
    }
  }

  routingSummaryEl.innerHTML = `
    <div>${algorithmLabel} : ${formatPath(primary.path)}</div>
    <div class="routing-details">
      <div class="routing-detail">
        <span>Distance totale</span>
        <strong>${primary.distance} km</strong>
      </div>
      <div class="routing-detail">
        <span>Temps estimé</span>
        <strong>${formatTravelTime(primary.estimatedTimeMinutes)}</strong>
      </div>
    </div>
    ${rerouteNotice}
  `;

  if (!comparison) {
    routingComparisonEl.hidden = true;
    routingComparisonEl.innerHTML = "";
    return;
  }

  const samePath = primary.path.join("→") === comparison.path.join("→");
  const sameDistance = primary.distance === comparison.distance;

  routingComparisonEl.hidden = false;
  routingComparisonEl.innerHTML = `
    <div class="routing-comparison-item">
      <h3>Dijkstra</h3>
      <p>${formatPath(primary.path)} — ${primary.distance} km — ${formatTravelTime(primary.estimatedTimeMinutes)}</p>
    </div>
    <div class="routing-comparison-item">
      <h3>Bellman-Ford</h3>
      <p>${formatPath(comparison.path)} — ${comparison.distance} km — ${formatTravelTime(comparison.estimatedTimeMinutes)}</p>
    </div>
    <p class="routing-match">
      ${
        samePath && sameDistance
          ? "Résultat identique : les deux algorithmes convergent vers le même optimum."
          : "Les algorithmes divergent sur ce réseau."
      }
    </p>
  `;
}

function setRoutingStatus(message, type = "") {
  routingStatusEl.textContent = message;
  routingStatusEl.className = type ? `status ${type}` : "status";
}

function runTraversal(type) {
  try {
    const start = traversalStartEl.value;
    const effectiveGraph = getEffectiveGraph();
    const order = type === "bfs" ? bfs(effectiveGraph, start) : dfs(effectiveGraph, start);
    const label = type === "bfs" ? "BFS" : "DFS";

    routingResult = null;
    renderRoutingResult();

    tourResult = null;
    renderTourResult();

    traversalResult = { type, start, order };
    renderTraversalResult();
    render({ resetTraversal: false, resetRouting: false });
    setTraversalStatus(`Parcours ${label} terminé depuis « ${start} » (${order.length} station${order.length > 1 ? "s" : ""}).`, "success");
  } catch (error) {
    setTraversalStatus(error.message, "error");
  }
}

function renderTraversalResult() {
  if (!traversalResult) {
    traversalResultEl.hidden = true;
    traversalSequenceEl.textContent = "";
    traversalStepsEl.innerHTML = "";
    return;
  }

  const { type, start, order } = traversalResult;
  const label = type === "bfs" ? "BFS" : "DFS";

  traversalResultEl.hidden = false;
  traversalSequenceEl.textContent = `Parcours ${label} (depuis ${start}) : ${formatVisitSequence(order)}`;
  traversalStepsEl.innerHTML = order
    .map(
      (station, index) =>
        `<li><span class="step-index">${index + 1}</span> Station <strong>${escapeHtml(station)}</strong></li>`,
    )
    .join("");
}

function setTraversalStatus(message, type = "") {
  traversalStatusEl.textContent = message;
  traversalStatusEl.className = type ? `status ${type}` : "status";
}

function renderSummary() {
  stationCountEl.textContent = String(graph.getStationNames().length);
  routeCountEl.textContent = String(graph.getRoutes().length);
  incidentCountEl.textContent = String(incidentManager.count());
}

function renderDashboard() {
  const analytics = computeNetworkAnalytics(getEffectiveGraph());

  if (!analytics) {
    dashboardEmptyEl.hidden = false;
    dashboardContentEl.hidden = true;
    centralityEmptyEl.hidden = false;
    renderCentralityCharts(centralityChartsEl, null);
    return;
  }

  dashboardEmptyEl.hidden = true;
  dashboardContentEl.hidden = false;
  centralityEmptyEl.hidden = true;

  dashStationsEl.textContent = String(analytics.stationCount);
  dashRoutesEl.textContent = String(analytics.routeCount);
  dashDegreeEl.textContent = String(analytics.averageDegree);
  dashTimeEl.textContent = analytics.averageTravelTimeLabel;
  dashDistanceEl.textContent = `${analytics.averageTravelDistanceKm} km`;
  dashPairsEl.textContent = `${analytics.reachablePairs} / ${analytics.totalPairs}`;

  dashCentralStationEl.textContent = analytics.mostCentral.station;
  dashCentralScoreEl.textContent = `Score ${analytics.mostCentral.score} — ${analytics.mostCentral.label}`;

  dashCriticalStationEl.textContent = analytics.mostCritical.station;
  dashCriticalScoreEl.textContent = `Score ${analytics.mostCritical.score} — ${analytics.mostCritical.label}`;

  dashAccessibleStationEl.textContent = analytics.mostAccessible.station;
  dashAccessibleScoreEl.textContent = `Score ${analytics.mostAccessible.score} — ${analytics.mostAccessible.label}`;

  const degreeMap = Object.fromEntries(analytics.degreeRanking.map((e) => [e.station, e.score]));
  const betweenMap = Object.fromEntries(analytics.betweennessRanking.map((e) => [e.station, e.score]));
  const maxDegree = analytics.degreeRanking[0]?.score || 1;
  const maxBetweenness = analytics.betweennessRanking[0]?.score || 1;
  const maxCloseness = analytics.closenessRanking[0]?.score || 1;

  dashboardTableBodyEl.innerHTML = analytics.closenessRanking
    .map(({ station, score: closeScore }) => {
      const degreeScore = degreeMap[station] ?? 0;
      const betweenScore = betweenMap[station] ?? 0;
      const isCentral = station === analytics.mostCentral.station;
      const isCritical = station === analytics.mostCritical.station;
      const isAccessible = station === analytics.mostAccessible.station;

      return `
        <tr class="${isCentral ? "row-central" : ""} ${isCritical ? "row-critical" : ""} ${isAccessible ? "row-closeness" : ""}">
          <td>
            <strong>${escapeHtml(station)}</strong>
            ${isCentral ? '<span class="table-tag tag-central">Degree</span>' : ""}
            ${isCritical ? '<span class="table-tag tag-critical">Between</span>' : ""}
            ${isAccessible ? '<span class="table-tag tag-closeness">Close</span>' : ""}
          </td>
          <td>${renderBarCell(degreeScore, maxDegree, "bar-fill-degree")}</td>
          <td>${renderBarCell(betweenScore, maxBetweenness, "bar-fill-between")}</td>
          <td>${renderBarCell(closeScore, maxCloseness, "bar-fill-closeness")}</td>
        </tr>
      `;
    })
    .join("");

  renderCentralityCharts(centralityChartsEl, analytics);
}

function renderBarCell(score, max, fillClass) {
  const pct = Math.round((score / max) * 100);
  return `
    <div class="bar-cell">
      <div class="bar-track"><div class="bar-fill ${fillClass}" style="width:${pct}%"></div></div>
      <span>${score.toFixed(3)}</span>
    </div>
  `;
}

function updateIncidentFormFields() {
  const isStationIncident = incidentTypeEl.value === "station_unavailable";
  incidentRouteFieldEl.hidden = isStationIncident;
  incidentStationFieldEl.hidden = !isStationIncident;
}

function renderIncidentsList() {
  const incidents = incidentManager.getAll();
  incidentsEmptyEl.hidden = incidents.length > 0;
  incidentsListEl.innerHTML = "";

  for (const incident of incidents) {
    const item = document.createElement("div");
    item.className = "list-item incident-item";
    item.innerHTML = `
      <div>
        <strong>${escapeHtml(describeIncident(incident))}</strong>
        <span class="badge incident-type-badge">${escapeHtml(incident.type)}</span>
      </div>
      <button type="button" class="danger" data-remove-incident="${escapeHtml(incident.id)}">Lever</button>
    `;
    incidentsListEl.appendChild(item);
  }

  incidentsListEl.querySelectorAll("[data-remove-incident]").forEach((button) => {
    button.addEventListener("click", () => {
      try {
        incidentManager.remove(button.dataset.removeIncident);
        setIncidentStatus("Incident levé.", "success");
        handleIncidentChange();
      } catch (error) {
        setIncidentStatus(error.message, "error");
      }
    });
  });
}

function setIncidentStatus(message, type = "") {
  incidentStatusEl.textContent = message;
  incidentStatusEl.className = type ? `status ${type}` : "status";
}

function renderStationSelects() {
  const stations = graph.getStationNames();
  const options = stations.map((name) => `<option value="${escapeHtml(name)}">${escapeHtml(name)}</option>`).join("");
  const placeholder = '<option value="" disabled selected>Sélectionner…</option>';

  routeFromEl.innerHTML = stations.length ? placeholder + options : placeholder;
  routeToEl.innerHTML = stations.length ? placeholder + options : placeholder;
  traversalStartEl.innerHTML = stations.length ? placeholder + options : placeholder;
  pathFromEl.innerHTML = stations.length ? placeholder + options : placeholder;
  pathToEl.innerHTML = stations.length ? placeholder + options : placeholder;
  incidentStationEl.innerHTML = stations.length ? placeholder + options : placeholder;

  const routes = graph.getRoutes();
  const routePlaceholder = '<option value="" disabled selected>Sélectionner une route…</option>';
  const routeOptions = routes
    .map(
      (route) =>
        `<option value="${escapeHtml(route.from)}::${escapeHtml(route.to)}">${escapeHtml(route.from)} ↔ ${escapeHtml(route.to)} (${route.distance} km)</option>`,
    )
    .join("");
  incidentRouteEl.innerHTML = routes.length ? routePlaceholder + routeOptions : routePlaceholder;
  tourStartEl.innerHTML = stations.length ? placeholder + options : placeholder;
}

function renderTourStationCheckboxes() {
  const stations = graph.getStationNames();
  const previouslyChecked = new Set(
    [...tourStationsEl.querySelectorAll('input[type="checkbox"]:checked')].map((input) => input.value),
  );

  if (stations.length === 0) {
    tourStationsEl.innerHTML = '<p class="empty-state">Aucune station disponible.</p>';
    return;
  }

  tourStationsEl.innerHTML = stations
    .map((name) => {
      const checked = previouslyChecked.has(name) || previouslyChecked.size === 0;
      return `
        <label class="tour-station-option">
          <input type="checkbox" name="tour-station" value="${escapeHtml(name)}" ${checked ? "checked" : ""} />
          ${escapeHtml(name)}
        </label>
      `;
    })
    .join("");
}

function renderStationsList() {
  const stations = [...graph.stations.values()].sort((a, b) => a.name.localeCompare(b.name));
  stationsEmptyEl.hidden = stations.length > 0;
  stationsListEl.innerHTML = "";

  for (const station of stations) {
    const item = document.createElement("div");
    item.className = "list-item";
    item.innerHTML = `
      <div>
        <strong>${escapeHtml(station.name)}</strong>
        <span class="badge">${escapeHtml(station.category)}</span>
      </div>
      <button type="button" class="danger" data-remove-station="${escapeHtml(station.name)}">Supprimer</button>
    `;
    stationsListEl.appendChild(item);
  }

  stationsListEl.querySelectorAll("[data-remove-station]").forEach((button) => {
    button.addEventListener("click", () => {
      const stationName = button.dataset.removeStation;
      try {
        graph.removeStation(stationName);
        setStatus(`Station « ${stationName} » supprimée.`, "success");
        render();
      } catch (error) {
        setStatus(error.message, "error");
      }
    });
  });
}

function renderRoutesList() {
  const routes = graph.getRoutes();
  routesEmptyEl.hidden = routes.length > 0;
  routesListEl.innerHTML = "";

  for (const route of routes) {
    const item = document.createElement("div");
    item.className = "list-item";
    item.innerHTML = `
      <div>
        <strong>${escapeHtml(route.from)} ↔ ${escapeHtml(route.to)}</strong>
        <span class="badge">${route.distance} km</span>
      </div>
      <button
        type="button"
        class="danger"
        data-remove-route="${escapeHtml(route.from)}::${escapeHtml(route.to)}"
      >
        Supprimer
      </button>
    `;
    routesListEl.appendChild(item);
  }

  routesListEl.querySelectorAll("[data-remove-route]").forEach((button) => {
    button.addEventListener("click", () => {
      const [from, to] = button.dataset.removeRoute.split("::");
      try {
        graph.removeRoute(from, to);
        setStatus(`Route ${from} ↔ ${to} supprimée.`, "success");
        render();
      } catch (error) {
        setStatus(error.message, "error");
      }
    });
  });
}

function setStatus(message, type = "") {
  statusMessageEl.textContent = message;
  statusMessageEl.className = type ? `status ${type}` : "status";
}

function downloadTextFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

render();
updateIncidentFormFields();
