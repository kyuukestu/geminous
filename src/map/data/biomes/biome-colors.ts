import type { BiomeId } from "@map/types/biomes.ts";

export const BIOME_COLORS: Partial<Record<BiomeId, string>> = {
  grasslands: "#6fbf4a",
  savannas: "#d6b73a",
  steppes: "#c9b87a",
  desert: "#e08a2e",
  forests: "#2f7d46",
  "rain-forests": "#1f8a4c",
  jungles: "#1f8a4c",
  "sub-alpine-forest": "#4f8a6a",
  wetland: "#3fa58a",
  swamps: "#4f7a5a",
  lakes: "#3f8fc4",
  rivers: "#3f8fc4",
  ponds: "#3f8fc4",
  "sea-shore": "#4aa3c9",
  oceans: "#2f78b0",
  mountains: "#8a7766",
  "arctic-mountains": "#a9c4d8",
  hills: "#9aa05a",
  valleys: "#7a8a5a",
  tundra: "#8ec5e8",
  volcanos: "#c4562a",
  ruins: "#8a8378",
};

export const DEFAULT_ROUTE_COLOR = "#a05cd6";
