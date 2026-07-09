// BFS — ordre de visite depuis start
export function bfs(graph, start) {
  const startName = normalizeStart(graph, start);
  const visited = new Set([startName]);
  const order = [];
  const queue = [startName];

  while (queue.length > 0) {
    const current = queue.shift();
    order.push(current);

    for (const { station } of graph.getNeighbors(current)) {
      if (!visited.has(station)) {
        visited.add(station);
        queue.push(station);
      }
    }
  }

  return order;
}

// DFS récursif
export function dfs(graph, start) {
  const startName = normalizeStart(graph, start);
  const visited = new Set();
  const order = [];

  function visit(station) {
    visited.add(station);
    order.push(station);

    for (const { station: neighbor } of graph.getNeighbors(station)) {
      if (!visited.has(neighbor)) {
        visit(neighbor);
      }
    }
  }

  visit(startName);
  return order;
}

export function formatVisitSequence(order) {
  return order.join(" → ");
}

function normalizeStart(graph, start) {
  if (typeof start !== "string" || !start.trim()) {
    throw new Error("Veuillez sélectionner une station de départ.");
  }

  const startName = start.trim();
  if (!graph.hasStation(startName)) {
    throw new Error(`La station « ${startName} » n'existe pas.`);
  }

  return startName;
}
