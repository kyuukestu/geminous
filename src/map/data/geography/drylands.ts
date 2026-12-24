import type { GeographicArea } from "@map/types/geographic-feature.ts";
import { buildFlankBand, type FlankBandOptions } from "@map/data/geography/flank-bands.ts";

export const DRYLAND_OPTIONS: FlankBandOptions = {
  side: "west",
  startX: -850,
  endX: 1500,
  baseWidth: 70,
  widthPerHalfWidth: 1.5,
  wobble: 0.45,
  phase: 4.0,
  ramp: 10,
  tuck: 0.12,
  smoothing: 4,
  rounding: 2,
};

export const drylands: GeographicArea[] = [
  {
    id: "dragon-spine-drylands",
    name: "Dragon Spine Drylands",
    type: "drylands",
    coordinates: buildFlankBand(DRYLAND_OPTIONS),
  },
];
