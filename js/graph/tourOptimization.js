import { dijkstra, estimateTravelTimeMinutes, formatPath, formatTravelTime } from "./pathfinding.js";

export function nearestNeighborTour(graph, start, stationsToVisit) {
  const remaining = new Set(stationsToVisit.filter((station) => station !== start));
  const order = [start];
  let current = start;

  while (remaining.size > 0) {
    let nearest = null;
    let nearestDistance = Infinity;

    for (const candidate of remaining) {
      const leg = dijkstra(graph, current, candidate);
      if (leg.distance < nearestDistance) {
        nearestDistance = leg.distance;
        nearest = candidate;
      }
    }

    if (!nearest) {
      throw new Error(`Impossible d'atteindre les stations restantes depuis « ${current} ».`);
    }

    order.push(nearest);
    remaining.delete(nearest);
    current = nearest;
  }

  return order;
}

// ordre de référence (alpha) pour comparer
export function baselineTourOrder(start, stationsToVisit) {
  const stops = [...new Set(stationsToVisit.filter((station) => station !== start))];
  stops.sort((a, b) => a.localeCompare(b));
  return [start, ...stops];
}

export function computeTourMetrics(graph, order) {
  if (order.length < 2) {
    return {
      order,
      totalDistance: 0,
      estimatedTimeMinutes: 0,
      segments: [],
      fullPath: [...order],
    };
  }

  let totalDistance = 0;
  const segments = [];
  const fullPath = [];

  for (let index = 0; index < order.length - 1; index += 1) {
    const leg = dijkstra(graph, order[index], order[index + 1]);
    totalDistance += leg.distance;
    segments.push({
      from: order[index],
      to: order[index + 1],
      distance: leg.distance,
      path: leg.path,
    });

    if (fullPath.length === 0) {
      fullPath.push(...leg.path);
    } else {
      fullPath.push(...leg.path.slice(1));
    }
  }

  return {
    order,
    totalDistance,
    estimatedTimeMinutes: estimateTravelTimeMinutes(totalDistance),
    segments,
    fullPath,
  };
}

export function optimizeTour(graph, start, stationsToVisit) {
  if (!start?.trim()) {
    throw new Error("Veuillez sélectionner une station de départ.");
  }

  const uniqueStops = [...new Set(stationsToVisit.filter(Boolean))];
  if (uniqueStops.length < 2) {
    throw new Error("Sélectionnez au moins deux stations (départ inclus).");
  }

  if (!uniqueStops.includes(start)) {
    uniqueStops.unshift(start);
  }

  const beforeOrder = baselineTourOrder(start, uniqueStops);
  const afterOrder = nearestNeighborTour(graph, start, uniqueStops);

  const before = computeTourMetrics(graph, beforeOrder);
  const after = computeTourMetrics(graph, afterOrder);

  const savings = before.totalDistance - after.totalDistance;
  const savingsPercent =
    before.totalDistance > 0 ? Math.round((savings / before.totalDistance) * 100) : 0;

  return {
    start,
    before,
    after,
    savings,
    savingsPercent,
  };
}

export { formatPath, formatTravelTime };
