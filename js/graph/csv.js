import { BusNetworkGraph } from "./BusNetworkGraph.js";

const CSV_HEADER = "Source,Destination,Distance";

// CSV : Source,Destination,Distance
export function graphFromCsv(csvText) {
  const graph = new BusNetworkGraph();
  const rows = parseCsvRows(csvText);

  for (const row of rows) {
    const [source, destination, distanceRaw] = row;

    if (!graph.hasStation(source)) {
      graph.addStation(source);
    }
    if (!graph.hasStation(destination)) {
      graph.addStation(destination);
    }

    if (!graph.hasRoute(source, destination)) {
      graph.addRoute(source, destination, distanceRaw);
    }
  }

  return graph;
}

export function graphToCsv(graph) {
  const lines = [CSV_HEADER];

  for (const route of graph.getRoutes()) {
    lines.push(`${route.from},${route.to},${route.distance}`);
  }

  return `${lines.join("\n")}\n`;
}

function parseCsvRows(csvText) {
  const lines = csvText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    throw new Error("Le fichier CSV est vide.");
  }

  const rows = [];
  const startIndex = isHeaderLine(lines[0]) ? 1 : 0;

  for (let i = startIndex; i < lines.length; i += 1) {
    const parts = lines[i].split(",").map((part) => part.trim());
    if (parts.length < 3) {
      throw new Error(`Ligne CSV invalide (${i + 1}) : ${lines[i]}`);
    }

    const [source, destination, distanceRaw] = parts;
    const distance = Number(distanceRaw);

    if (!source || !destination) {
      throw new Error(`Ligne CSV invalide (${i + 1}) : stations manquantes.`);
    }
    if (!Number.isFinite(distance) || distance <= 0) {
      throw new Error(`Ligne CSV invalide (${i + 1}) : distance incorrecte.`);
    }

    rows.push([source, destination, distance]);
  }

  if (rows.length === 0) {
    throw new Error("Aucune route valide trouvée dans le CSV.");
  }

  return rows;
}

function isHeaderLine(line) {
  const normalized = line.toLowerCase().replace(/\s/g, "");
  return normalized === "source,destination,distance";
}
