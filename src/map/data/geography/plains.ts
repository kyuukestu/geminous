import type { GeographicArea } from "@map/types/geographic-feature.ts";
import { chaikin, type Point } from "@map/data/geography/flank-bands.ts";
import { DESERT_EAST_BORDER } from "@map/data/geography/deserts.ts";
import { spineAt, spineSlice } from "@map/data/geography/terrain-utils.ts";

const FAR = 7900;
const WEST_X = -250; // where the plains begin along the range
const D1_X = 1200; // where the meadow|savanna divider meets the range

const round = (pts: Point[]): Point[] => pts.map(([x, y]) => [Math.round(x), Math.round(y)]);

// Northern border: about 100-130 units inland from the continent's coast,
// split at the two divider starts so each biome can reuse its piece.
const NORTH_WEST: Point[] = [
  [-60, 1095],
  [0, 1080],
  [150, 1050],
  [300, 1010],
  [450, 985],
  [600, 975],
  [700, 900],
  [800, 800],
  [900, 760],
  [1000, 700],
];
const NORTH_MID: Point[] = [
  [1000, 700],
  [1100, 650],
  [1250, 640],
  [1400, 640],
  [1550, 650],
  [1700, 700],
  [1850, 650],
];
const NORTH_EAST: Point[] = [
  [1850, 650],
  [2000, 720],
  [2150, 700],
  [2400, 720],
  [FAR, 720],
];

// Divider 1 (meadow | savanna). It ends on the spine, hidden under the rainforest.
const D1: Point[] = round(
  chaikin(
    [[1000, 700], [1050, 900], [1010, 1100], [1080, 1300], [1130, 1500], spineAt(D1_X)],
    2,
  ),
);

// Divider 2 (savanna | steppe). It runs well east of the bend's rainforest.
const D2: Point[] = round(
  chaikin(
    [
      [1850, 650],
      [1880, 900],
      [1940, 1150],
      [1900, 1400],
      [2000, 1650],
      [2080, 1900],
      [2040, 2200],
      [2120, 2600],
      [2060, FAR],
    ],
    2,
  ),
);

function buildMeadow(): Point[] {
  const spineWest = spineSlice(WEST_X, D1_X);
  const [wx, wy] = spineWest[0];
  // Rounded western end, so the meadow tapers out instead of ending in a straight cut.
  const cap: Point[] = [
    [wx - 12, wy - 75],
    [wx + 35, wy - 155],
    [wx + 120, wy - 215],
  ];
  return [...NORTH_WEST, ...D1.slice(1), ...spineWest.slice().reverse(), ...cap];
}

function buildSavanna(): Point[] {
  const spineEast = spineSlice(D1_X);
  return [
    ...NORTH_MID,
    ...D2.slice(1),
    ...DESERT_EAST_BORDER.slice().reverse(), // shares the desert's border exactly
    ...spineEast.slice().reverse(), // tip back around the bend
    ...D1.slice().reverse().slice(1),
  ];
}

function buildSteppe(): Point[] {
  return [...NORTH_EAST, [FAR, FAR], ...D2.slice().reverse()];
}

export const plains: GeographicArea[] = [
  { id: "great-plains-meadows", name: "Great Meadows", type: "meadow", coordinates: buildMeadow() },
  {
    id: "great-plains-savanna",
    name: "Golden Savanna",
    type: "savanna",
    coordinates: buildSavanna(),
  },
  { id: "great-plains-steppe", name: "Eastern Steppe", type: "steppe", coordinates: buildSteppe() },
];

// ---------- Color blend zones ----------
export interface BlendStrip {
  id: string;
  coordinates: Point[];
  from: "meadow" | "savanna";
  to: "savanna" | "steppe";
  t: number; // 0 = fully the "from" color, 1 = fully the "to" color
}

const STEPS = 12; // more steps = smoother gradient, more polygons

const smoothstep = (t: number) => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

// y of a left-to-right polyline at a given x.
function yOnBorder(border: Point[], x: number): number {
  for (let i = 0; i < border.length - 1; i++) {
    const [ax, ay] = border[i];
    const [bx, by] = border[i + 1];
    if (x >= ax && x <= bx) return ay + ((by - ay) * (x - ax)) / (bx - ax || 1);
  }
  return border[border.length - 1][1];
}

// Copy of a divider moved east. The top end slides along the north border;
// optionally the bottom end converges back onto the original (for a divider
// that ends hidden under the range).
function shiftEast(line: Point[], dx: number, border: Point[], pinEnd: boolean): Point[] {
  const n = line.length;
  return line.map(([x, y], i) => {
    const k = pinEnd ? smoothstep((n - 1 - i) / (n * 0.3)) : 1;
    const nx = x + dx * k;
    return [Math.round(nx), i === 0 ? Math.round(yOnBorder(border, nx)) : y] as Point;
  });
}

function blendStrips(
  id: string,
  divider: Point[],
  border: Point[],
  width: number,
  from: BlendStrip["from"],
  to: BlendStrip["to"],
  pinEnd: boolean,
): BlendStrip[] {
  const strips: BlendStrip[] = [];
  // Widest first. Each narrower strip is drawn over it, so a point's color
  // comes from the narrowest strip that still reaches it, with no hairline gaps.
  for (let m = STEPS; m >= 1; m--) {
    const dx = (width * m) / STEPS;
    const shifted = shiftEast(divider, dx, border, pinEnd);
    const x0 = divider[0][0];
    const x1 = shifted[0][0];
    const topEdge = border.filter(([x]) => x > x0 && x < x1).reverse() // follow the north border
      .map(([x, y]) => [x, y] as Point);
    strips.push({
      id: `${id}-${m}`,
      coordinates: [...divider, ...shifted.slice().reverse(), ...topEdge],
      from,
      to,
      t: (m - 0.5) / STEPS,
    });
  }
  return strips;
}

export const blends: BlendStrip[] = [
  ...blendStrips("meadow-savanna", D1, NORTH_MID, 260, "meadow", "savanna", true),
  ...blendStrips("savanna-steppe", D2, NORTH_EAST, 300, "savanna", "steppe", false),
];
