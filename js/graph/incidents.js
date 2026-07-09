import { BusNetworkGraph } from "./BusNetworkGraph.js";

export const INCIDENT_TYPES = {
  route_closure: { label: "Fermeture de route", blocksRoute: true },
  accident: { label: "Accident", blocksRoute: true },
  roadworks: { label: "Travaux", blocksRoute: true },
  station_unavailable: { label: "Station indisponible", blocksStation: true },
};

export class IncidentManager {
  constructor() {
    this.incidents = [];
    this.nextId = 1;
  }

  add(incident) {
    const typeConfig = INCIDENT_TYPES[incident.type];
    if (!typeConfig) {
      throw new Error("Type d'incident inconnu.");
    }

    if (typeConfig.blocksStation) {
      if (!incident.station?.trim()) {
        throw new Error("Veuillez sélectionner une station.");
      }

      const station = incident.station.trim();
      if (this.#hasStationIncident(station)) {
        throw new Error(`La station « ${station} » est déjà indisponible.`);
      }

      const entry = {
        id: this.#nextId(),
        type: incident.type,
        station,
      };
      this.incidents.push(entry);
      return entry;
    }

    const routeFrom = incident.routeFrom?.trim();
    const routeTo = incident.routeTo?.trim();
    if (!routeFrom || !routeTo) {
      throw new Error("Veuillez sélectionner une route.");
    }

    const routeKey = BusNetworkGraph.edgeKey(routeFrom, routeTo);
    if (this.#hasRouteIncident(routeKey)) {
      throw new Error(`La route ${routeFrom} ↔ ${routeTo} est déjà bloquée.`);
    }

    const entry = {
      id: this.#nextId(),
      type: incident.type,
      routeFrom,
      routeTo,
    };
    this.incidents.push(entry);
    return entry;
  }

  remove(id) {
    const index = this.incidents.findIndex((incident) => incident.id === id);
    if (index === -1) {
      throw new Error("Incident introuvable.");
    }
    this.incidents.splice(index, 1);
  }

  clear() {
    this.incidents = [];
  }

  getAll() {
    return [...this.incidents];
  }

  count() {
    return this.incidents.length;
  }

  #nextId() {
    const id = `inc-${this.nextId}`;
    this.nextId += 1;
    return id;
  }

  #hasStationIncident(station) {
    return this.incidents.some(
      (incident) => incident.type === "station_unavailable" && incident.station === station,
    );
  }

  #hasRouteIncident(routeKey) {
    return this.incidents.some(
      (incident) =>
        incident.routeFrom &&
        incident.routeTo &&
        BusNetworkGraph.edgeKey(incident.routeFrom, incident.routeTo) === routeKey,
    );
  }
}

// Retourne une copie du graphe avec routes/stations bloquées
export function applyIncidentsToGraph(baseGraph, incidents) {
  const effectiveGraph = baseGraph.clone();

  for (const incident of incidents) {
    if (incident.type === "station_unavailable" && incident.station) {
      if (effectiveGraph.hasStation(incident.station)) {
        effectiveGraph.removeStation(incident.station);
      }
      continue;
    }

    if (incident.routeFrom && incident.routeTo && effectiveGraph.hasRoute(incident.routeFrom, incident.routeTo)) {
      effectiveGraph.removeRoute(incident.routeFrom, incident.routeTo);
    }
  }

  return effectiveGraph;
}

export function getBlockedResources(incidents) {
  const blockedStations = new Set();
  const blockedRoutes = new Set();

  for (const incident of incidents) {
    if (incident.type === "station_unavailable" && incident.station) {
      blockedStations.add(incident.station);
    } else if (incident.routeFrom && incident.routeTo) {
      blockedRoutes.add(BusNetworkGraph.edgeKey(incident.routeFrom, incident.routeTo));
    }
  }

  return { blockedStations, blockedRoutes };
}

export function describeIncident(incident) {
  const typeLabel = INCIDENT_TYPES[incident.type]?.label ?? incident.type;

  if (incident.type === "station_unavailable") {
    return `${typeLabel} — station ${incident.station}`;
  }

  return `${typeLabel} — route ${incident.routeFrom} ↔ ${incident.routeTo}`;
}
