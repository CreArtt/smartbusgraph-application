export const AVERAGE_BUS_SPEED_KMH = 30; // km/h, pour l'affichage temps

export function estimateTravelTimeMinutes(distanceKm) {
  return Math.round((distanceKm / AVERAGE_BUS_SPEED_KMH) * 60);
}

export function formatPath(path) {
  return path.join(" → ");
}

export function formatTravelTime(minutes) {
  if (minutes < 60) {
    return `${minutes} min`;
  }

  const hours = Math.floor(minutes / 60);
  const remaining = minutes % 60;
  return remaining > 0 ? `${hours} h ${remaining} min` : `${hours} h`;
}

export function dijkstra(graph, from, to) {
  return shortestPath(graph, from, to, "dijkstra");
}

export function bellmanFord(graph, from, to) {
  return shortestPath(graph, from, to, "bellman-ford");
}

function shortestPath(graph, from, to, algorithm) {
  const { start, end } = validateEndpoints(graph, from, to);

  if (start === end) {
    return buildResult(algorithm, [start], 0);
  }

  const result =
    algorithm === "dijkstra"
      ? runDijkstra(graph, start, end)
      : runBellmanFord(graph, start, end);

  if (!result) {
    throw new Error(`Aucun itinéraire entre « ${start} » et « ${end} ».`);
  }

  return buildResult(algorithm, result.path, result.distance);
}

function runDijkstra(graph, start, end) {
  const stations = graph.getStationNames();
  const distances = new Map(stations.map((station) => [station, Infinity]));
  const previous = new Map();
  const visited = new Set();

  distances.set(start, 0);

  while (visited.size < stations.length) {
    let current = null;
    let minDistance = Infinity;

    for (const [station, distance] of distances) {
      if (!visited.has(station) && distance < minDistance) {
        minDistance = distance;
        current = station;
      }
    }

    if (current === null || minDistance === Infinity) {
      break;
    }

    if (current === end) {
      break;
    }

    visited.add(current);

    for (const { station: neighbor, distance: edgeWeight } of graph.getNeighbors(current)) {
      const alternative = distances.get(current) + edgeWeight;
      if (alternative < distances.get(neighbor)) {
        distances.set(neighbor, alternative);
        previous.set(neighbor, current);
      }
    }
  }

  if (distances.get(end) === Infinity) {
    return null;
  }

  return {
    path: reconstructPath(previous, start, end),
    distance: distances.get(end),
  };
}

function runBellmanFord(graph, start, end) {
  const stations = graph.getStationNames();
  const distances = new Map(stations.map((station) => [station, Infinity]));
  const previous = new Map();

  distances.set(start, 0);

  for (let iteration = 0; iteration < stations.length - 1; iteration += 1) {
    let updated = false;

    for (const route of graph.getRoutes()) {
      updated =
        relaxEdge(route.from, route.to, route.distance, distances, previous) || updated;
      updated =
        relaxEdge(route.to, route.from, route.distance, distances, previous) || updated;
    }

    if (!updated) {
      break;
    }
  }

  if (distances.get(end) === Infinity) {
    return null;
  }

  return {
    path: reconstructPath(previous, start, end),
    distance: distances.get(end),
  };
}

function relaxEdge(from, to, weight, distances, previous) {
  if (distances.get(from) === Infinity) {
    return false;
  }

  const alternative = distances.get(from) + weight;
  if (alternative < distances.get(to)) {
    distances.set(to, alternative);
    previous.set(to, from);
    return true;
  }

  return false;
}

function reconstructPath(previous, start, end) {
  const path = [];
  let current = end;

  while (current !== undefined) {
    path.unshift(current);
    if (current === start) {
      return path;
    }
    current = previous.get(current);
  }

  return null;
}

function buildResult(algorithm, path, distance) {
  return {
    algorithm,
    path,
    distance,
    estimatedTimeMinutes: estimateTravelTimeMinutes(distance),
  };
}

function validateEndpoints(graph, from, to) {
  if (typeof from !== "string" || !from.trim() || typeof to !== "string" || !to.trim()) {
    throw new Error("Veuillez sélectionner une station de départ et une destination.");
  }

  const start = from.trim();
  const end = to.trim();

  if (!graph.hasStation(start)) {
    throw new Error(`La station de départ « ${start} » n'existe pas.`);
  }
  if (!graph.hasStation(end)) {
    throw new Error(`La destination « ${end} » n'existe pas.`);
  }
  if (start === end) {
    throw new Error("La destination doit être différente du point de départ.");
  }

  return { start, end };
}

export function isEdgeOnPath(from, to, path) {
  for (let index = 0; index < path.length - 1; index += 1) {
    const a = path[index];
    const b = path[index + 1];
    if ((a === from && b === to) || (a === to && b === from)) {
      return true;
    }
  }
  return false;
}
