import type { GeographicArea } from "@map/types/geographic-feature.ts";
import { buildFlankBand } from "@map/data/geography/flank-bands.ts";

export const rainforests: GeographicArea[] = [
  {
    id: "dragon-spine-rainforest",
    name: "Dragon Spine Rainforest",
    type: "rainforest",
    coordinates: buildFlankBand({
      side: "east",
      startX: -300,
      baseWidth: 45,
      widthPerHalfWidth: 1.0,
      wobble: 0.35,
      phase: 1.3,
      ramp: 8,
      tuck: 0.12,
      smoothing: 3,
      rounding: 2,
    }),
  },
];
