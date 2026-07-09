// Graphe non orienté : stations + routes (distance en km)
export class BusNetworkGraph {
  constructor() {
    this.stations = new Map();
    this.routes = new Map();
  }

  static edgeKey(a, b) {
    return [a, b].sort().join("::");
  }

  hasStation(name) {
    return this.stations.has(name);
  }

  hasRoute(from, to) {
    return this.routes.has(BusNetworkGraph.edgeKey(from, to));
  }

  addStation(name, category = "standard") {
    const trimmed = this.#normalizeName(name);
    if (this.stations.has(trimmed)) {
      throw new Error(`La station « ${trimmed} » existe déjà.`);
    }

    const station = { name: trimmed, category };
    this.stations.set(trimmed, station);
    return station;
  }

  removeStation(name) {
    const trimmed = this.#normalizeName(name);
    if (!this.stations.has(trimmed)) {
      throw new Error(`La station « ${trimmed} » n'existe pas.`);
    }

    this.stations.delete(trimmed);

    for (const key of [...this.routes.keys()]) {
      const route = this.routes.get(key);
      if (route.from === trimmed || route.to === trimmed) {
        this.routes.delete(key);
      }
    }
  }

  addRoute(from, to, distance) {
    const source = this.#normalizeName(from);
    const destination = this.#normalizeName(to);

    if (source === destination) {
      throw new Error("Une route doit relier deux stations distinctes.");
    }

    if (!this.stations.has(source)) {
      throw new Error(`La station source « ${source} » n'existe pas.`);
    }
    if (!this.stations.has(destination)) {
      throw new Error(`La station destination « ${destination} » n'existe pas.`);
    }

    const parsedDistance = Number(distance);
    if (!Number.isFinite(parsedDistance) || parsedDistance <= 0) {
      throw new Error("La distance doit être un nombre strictement positif.");
    }

    const key = BusNetworkGraph.edgeKey(source, destination);
    if (this.routes.has(key)) {
      throw new Error(`Une route existe déjà entre ${source} et ${destination}.`);
    }

    const route = { from: source, to: destination, distance: parsedDistance };
    this.routes.set(key, route);
    return route;
  }

  removeRoute(from, to) {
    const source = this.#normalizeName(from);
    const destination = this.#normalizeName(to);
    const key = BusNetworkGraph.edgeKey(source, destination);

    if (!this.routes.has(key)) {
      throw new Error(`Aucune route entre ${source} et ${destination}.`);
    }

    this.routes.delete(key);
  }

  getStationNames() {
    return [...this.stations.keys()].sort((a, b) => a.localeCompare(b));
  }

  getRoutes() {
    return [...this.routes.values()].sort((a, b) => {
      const fromCompare = a.from.localeCompare(b.from);
      return fromCompare !== 0 ? fromCompare : a.to.localeCompare(b.to);
    });
  }

  getNeighbors(stationName) {
    const name = this.#normalizeName(stationName);
    if (!this.stations.has(name)) {
      throw new Error(`La station « ${name} » n'existe pas.`);
    }

    const neighbors = [];
    for (const route of this.routes.values()) {
      if (route.from === name) {
        neighbors.push({ station: route.to, distance: route.distance });
      } else if (route.to === name) {
        neighbors.push({ station: route.from, distance: route.distance });
      }
    }

    return neighbors.sort((a, b) => a.station.localeCompare(b.station));
  }

  clear() {
    this.stations.clear();
    this.routes.clear();
  }

  clone() {
    const copy = new BusNetworkGraph();
    for (const station of this.stations.values()) {
      copy.stations.set(station.name, { ...station });
    }
    for (const route of this.routes.values()) {
      const key = BusNetworkGraph.edgeKey(route.from, route.to);
      copy.routes.set(key, { ...route });
    }
    return copy;
  }

  #normalizeName(name) {
    if (typeof name !== "string") {
      throw new Error("Le nom de station doit être une chaîne de caractères.");
    }

    const trimmed = name.trim();
    if (!trimmed) {
      throw new Error("Le nom de station ne peut pas être vide.");
    }

    return trimmed;
  }
}
