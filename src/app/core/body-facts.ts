// Mean radii in km, NASA/JPL Solar System Dynamics. Nominal solar radius (IAU B3).
export const radii:Readonly<Record<string,number>> = {
  Soleil:695700,Mercure:2439.4,Vénus:6051.8,Terre:6371.0084,Mars:3389.50,
  Jupiter:69911,Saturne:58232,Uranus:25362,Neptune:24622,
  Lune:1737.4,Io:1821.49,Europe:1560.80,Ganymède:2631.20,Callisto:2410.30
};
export const normalize = (s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
