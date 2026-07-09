import { dijkstra, estimateTravelTimeMinutes, formatTravelTime } from "./pathfinding.js";

export function computeNetworkAnalytics(graph) {
  const stations = graph.getStationNames();
  const routes = graph.getRoutes();

  if (stations.length === 0) {
    return null;
  }

  const averageDegree = computeAverageDegree(graph, stations);
  const travelMetrics = computeAverageTravelMetrics(graph, stations);
  const degreeCentrality = computeDegreeCentrality(graph, stations);
  const betweennessCentrality = computeBetweennessCentrality(graph, stations);
  const closenessCentrality = computeClosenessCentrality(graph, stations);

  const mostCentral = findTopEntry(degreeCentrality);
  const mostCritical = findTopEntry(betweennessCentrality);
  const mostAccessible = findTopEntry(closenessCentrality);

  return {
    stationCount: stations.length,
    routeCount: routes.length,
    averageDegree: round(averageDegree, 2),
    averageTravelDistanceKm: round(travelMetrics.averageDistance, 2),
    averageTravelTimeMinutes: travelMetrics.averageTimeMinutes,
    averageTravelTimeLabel: formatTravelTime(travelMetrics.averageTimeMinutes),
    reachablePairs: travelMetrics.reachablePairs,
    totalPairs: travelMetrics.totalPairs,
    mostCentral: {
      station: mostCentral.station,
      score: round(mostCentral.score, 3),
      label: "Degree Centrality",
    },
    mostCritical: {
      station: mostCritical.station,
      score: round(mostCritical.score, 3),
      label: "Betweenness Centrality",
    },
    mostAccessible: {
      station: mostAccessible.station,
      score: round(mostAccessible.score, 3),
      label: "Closeness Centrality",
    },
    degreeCentrality,
    betweennessCentrality,
    closenessCentrality,
    degreeRanking: toRanking(degreeCentrality),
    betweennessRanking: toRanking(betweennessCentrality),
    closenessRanking: toRanking(closenessCentrality),
  };
}

function computeAverageDegree(graph, stations) {
  let total = 0;
  for (const station of stations) {
    total += graph.getNeighbors(station).length;
  }
  return total / stations.length;
}

function computeAverageTravelMetrics(graph, stations) {
  let distanceSum = 0;
  let reachablePairs = 0;
  const totalPairs = stations.length * (stations.length - 1);

  for (let i = 0; i < stations.length; i += 1) {
    for (let j = 0; j < stations.length; j += 1) {
      if (i === j) {
        continue;
      }

      try {
        const result = dijkstra(graph, stations[i], stations[j]);
        distanceSum += result.distance;
        reachablePairs += 1;
      } catch {
        // pas de chemin
      }
    }
  }

  const averageDistance = reachablePairs > 0 ? distanceSum / reachablePairs : 0;
  return {
    averageDistance,
    averageTimeMinutes: estimateTravelTimeMinutes(averageDistance),
    reachablePairs,
    totalPairs,
  };
}

function computeDegreeCentrality(graph, stations) {
  const maxDegree = Math.max(1, stations.length - 1);
  const scores = {};

  for (const station of stations) {
    scores[station] = graph.getNeighbors(station).length / maxDegree;
  }

  return scores;
}

function computeBetweennessCentrality(graph, stations) {
  const scores = Object.fromEntries(stations.map((station) => [station, 0]));

  for (let i = 0; i < stations.length; i += 1) {
    for (let j = i + 1; j < stations.length; j += 1) {
      const source = stations[i];
      const target = stations[j];

      try {
        const path = dijkstra(graph, source, target).path;
        for (let k = 1; k < path.length - 1; k += 1) {
          scores[path[k]] += 1;
        }
      } catch {
        // pas de chemin
      }
    }
  }

  const normalizer = stations.length > 2 ? 2 / ((stations.length - 1) * (stations.length - 2)) : 1;
  for (const station of stations) {
    scores[station] *= normalizer;
  }

  return scores;
}

function computeClosenessCentrality(graph, stations) {
  const rawScores = {};

  for (const source of stations) {
    let distanceSum = 0;
    let reachableCount = 0;

    for (const target of stations) {
      if (source === target) {
        continue;
      }

      try {
        distanceSum += dijkstra(graph, source, target).distance;
        reachableCount += 1;
      } catch {
        // isolée
      }
    }

    rawScores[source] =
      reachableCount > 0 && distanceSum > 0 ? reachableCount / distanceSum : 0;
  }

  const maxScore = Math.max(...Object.values(rawScores), 0.0001);
  const scores = {};

  for (const station of stations) {
    scores[station] = rawScores[station] / maxScore;
  }

  return scores;
}

function findTopEntry(scores) {
  let topStation = "";
  let topScore = -Infinity;

  for (const [station, score] of Object.entries(scores)) {
    if (score > topScore) {
      topScore = score;
      topStation = station;
    }
  }

  return { station: topStation, score: topScore };
}

function toRanking(scores) {
  return Object.entries(scores)
    .map(([station, score]) => ({ station, score }))
    .sort((a, b) => b.score - a.score || a.station.localeCompare(b.station));
}

function round(value, digits) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}
