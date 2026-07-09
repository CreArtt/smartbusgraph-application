export const EXAMPLE_NETWORK_CSV = `Source,Destination,Distance
Gare,Mairie,2
Gare,Hopital,3
Gare,Stade,4
Gare,Gare-N,2
Gare,Gare-S,2
Gare,Centre,1
Centre,Mairie,1
Centre,Mall,3
Centre,Gare-S,4
Mairie,Parc,2
Mairie,Univ,4
Hopital,Univ,2
Hopital,Industrie,5
Stade,Parc,2
Stade,Gare-N,5
Stade,Nord,6
Parc,Nord,4
Univ,Port,5
Univ,Est,3
Univ,Tech,2
Port,Plage,4
Port,Mall,3
Port,Rivage,2
Plage,Rivage,1
Plage,Est,5
Mall,Est,3
Mall,Sud,5
Industrie,Aeroport,7
Industrie,Sud,4
Industrie,Tech,3
Aeroport,Ouest,8
Aeroport,Sud,6
Nord,Ouest,9
Gare-N,Nord,3
Gare-S,Sud,3
Tech,Est,2
Rivage,Est,4
`;

export const EXAMPLE_STATION_CATEGORIES = {
  Gare: "hub",
  Port: "hub",
  Univ: "hub",
  Centre: "hub",
  Nord: "terminus",
  Sud: "terminus",
  Est: "terminus",
  Ouest: "terminus",
  Aeroport: "terminus",
  Plage: "terminus",
};
