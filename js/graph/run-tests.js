// Tests rapides (node js/graph/run-tests.js ou npm run test:graph)
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { BusNetworkGraph } from "./BusNetworkGraph.js";
import { graphFromCsv, graphToCsv } from "./csv.js";
import { bfs, dfs } from "./traversal.js";
import { bellmanFord, dijkstra } from "./pathfinding.js";
import { IncidentManager, applyIncidentsToGraph } from "./incidents.js";
import { optimizeTour } from "./tourOptimization.js";
import { computeNetworkAnalytics } from "./analytics.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const exampleCsv = readFileSync(join(__dirname, "../../data/example-network.csv"), "utf8");

const MINI_CSV = `Source,Destination,Distance
A,B,5
A,C,3
B,D,2
D,E,6`;

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

const graph = new BusNetworkGraph();
graph.addStation("A");
graph.addStation("B");
graph.addRoute("A", "B", 5);

assert(graph.hasStation("A"), "Station A attendue");
assert(graph.hasRoute("A", "B"), "Route A-B attendue");
assert(graph.getNeighbors("A")[0].distance === 5, "Distance voisin incorrecte");

graph.removeStation("B");
assert(!graph.hasStation("B"), "Station B doit être supprimée");
assert(graph.getRoutes().length === 0, "Routes liées à B supprimées");

const imported = graphFromCsv(exampleCsv);
assert(imported.getStationNames().length === 20, "20 stations dans l'exemple");
assert(imported.getRoutes().length === 37, "37 routes dans l'exemple");

const roundTrip = graphFromCsv(graphToCsv(imported));
assert(roundTrip.getRoutes().length === 37, "Export/import CSV cohérent");

const analytics = computeNetworkAnalytics(imported);
assert(analytics.stationCount === 20, "Analytics — stations");
assert(analytics.routeCount === 37, "Analytics — routes");
assert(analytics.averageDegree > 0, "Analytics — degré moyen");
assert(analytics.mostCentral.station.length > 0, "Analytics — station centrale");
assert(analytics.mostCritical.station.length > 0, "Analytics — station critique");
assert(analytics.degreeRanking.length === 20, "Analytics — classement degré");
assert(analytics.closenessRanking.length === 20, "Analytics — classement closeness");
assert(analytics.mostAccessible.station.length > 0, "Analytics — station accessible");

const mini = graphFromCsv(MINI_CSV);
assert(bfs(mini, "A").join(",") === "A,B,C,D,E", "BFS depuis A");
assert(dfs(mini, "A").join(",") === "A,B,D,E,C", "DFS depuis A");

const pathAtoE = dijkstra(mini, "A", "E");
assert(pathAtoE.path.join(",") === "A,B,D,E", "Chemin A→E");
assert(pathAtoE.distance === 13, "Distance A→E = 13 km");

const incidents = new IncidentManager();
incidents.add({ type: "route_closure", routeFrom: "B", routeTo: "D" });
const withIncident = applyIncidentsToGraph(mini, incidents.getAll());

try {
  dijkstra(withIncident, "A", "E");
  throw new Error("A→E devrait échouer sans route B-D");
} catch (error) {
  assert(error.message.includes("Aucun itinéraire"), "Pas de chemin A→E après incident");
}

const tour = optimizeTour(mini, "A", ["A", "B", "C", "D", "E"]);
assert(tour.savings === 10, "Gain tournée = 10 km");

console.log("OK — tous les tests passent.");
