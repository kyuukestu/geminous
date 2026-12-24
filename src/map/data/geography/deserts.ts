import type { GeographicArea } from "@/map/types/geographic-feature.ts";
import { buildFlankOuterEdge, type Point } from "@/map/data/geography/flank-bands.ts";
import { DRYLAND_OPTIONS } from "@/map/data/geography/drylands.ts";
// import { densify, spine } from "./mountains.ts";
import { densify, spine } from "@/map/data/geography/mountains.ts";
const FAR = 7900;

export const DESERT_EAST_BORDER: Point[] = [
  [1470, 2300],
  [1500, 2600],
  [1450, FAR],
];

function buildDesert(): Point[] {
  const edge = buildFlankOuterEdge(DRYLAND_OPTIONS);
  if (edge.length === 0) return [];

  const first = edge[0];

  // Follow the spine from where the drylands end, around the bend, to the tip.
  // The mountains are drawn on top, so this boundary stays hidden.
  const samples = densify(spine);
  const bendStart = samples.findIndex(([x]) => x >= (DRYLAND_OPTIONS.endX ?? 0));
  const alongSpine: Point[] = samples
    .slice(Math.max(0, bendStart))
    .map(([x, y]) => [Math.round(x), Math.round(y)]);

  // From the tip, the eastern border runs south, hugging the end of the range.
  const southBorder: Point[] = DESERT_EAST_BORDER;

  // Northern border west of the foothills (unchanged).
  const westernBorder: Point[] = [
    [-FAR, 1200],
    [-2200, 1205],
    [-1700, 1170],
    [-1400, 1215],
    [-1150, 1185],
    [-1000, 1225],
  ];

  return [
    ...edge,
    ...alongSpine,
    ...southBorder,
    [-FAR, FAR],
    ...westernBorder,
    first,
  ];
}

export const deserts: GeographicArea[] = [
  {
    id: "southern-desert",
    name: "Southern Desert",
    type: "desert",
    coordinates: buildDesert(),
  },
];
