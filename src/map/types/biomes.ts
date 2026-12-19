export type ForestBiome =
  | "forests"
  | "rain-forests"
  | "jungles"
  | "sub-alpine-forest";

export type GrasslandBiome =
  | "grasslands"
  | "steppes"
  | "savannas";

export type MountainBiome =
  | "mountains"
  | "arctic-mountains";

export type CaveBiome =
  | "caves"
  | "ice-caves"
  | "heated-cave"
  | "magnetic-cave";

export type FreshwaterBiome =
  | "rivers"
  | "lakes"
  | "ponds"
  | "swamps";

export type MarineBiome =
  | "oceans"
  | "glacial-water"
  | "sea-shore";

export type SettlementBiome =
  | "urban-city"
  | "sub-urban-town"
  | "rural-village";

export type BiomeId =
  | ForestBiome
  | GrasslandBiome
  | MountainBiome
  | CaveBiome
  | FreshwaterBiome
  | MarineBiome
  | SettlementBiome
  | "hills"
  | "valleys"
  | "volcanos"
  | "desert"
  | "tundra"
  | "ruins"
  | "wetland";
