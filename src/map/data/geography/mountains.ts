import type { GeographicArea } from "../../types/geographic-feature.ts";

type Point = [number, number];
export type SpinePoint = [x: number, y: number, halfWidth: number];
type Side = "east" | "west";

// Sway phase for each flank (left of travel = west, right = east).
export const SIDE_PHASE: Record<Side, number> = { west: 0, east: 2.1 };

// Tuning knobs
const SEED = 9; // change for a different (but still repeatable) shape
const STEP = 30; // distance between outline points; smaller = finer detail
const ROUGHNESS = 0.1; // random edge jitter, as a fraction of local half-width
const SPUR_CHANCE = 0.15; // chance that an outline point juts out as a spur
const SPUR_SIZE = 0.25; // max extra reach of a spur, as a fraction of half-width
const SWAY = 0.5; // slow widening and narrowing along the edges

// The mountain edge's smooth outline, before jitter and spurs are added.
// The bands are built from this.
export function edgeEnvelope(hw: number, i: number, side: Side) {
  const sway = Math.sin(i * 0.28 + SIDE_PHASE[side]) * SWAY;
  return hw * Math.max(0.35, 1 + sway);
}

// Centerline in reference-image pixels (x, y), with half-width at each point.
// It meanders, and pinches and swells, so the range is not a straight band.
export const spine: SpinePoint[] = [
  [-850, 1215, 22], // northwestern foothills, narrow
  [-660, 1210, 45],
  [-470, 1262, 70],
  [-270, 1325, 58],
  [-60, 1362, 78],
  [150, 1438, 92], // first massif
  [350, 1482, 78],
  [550, 1530, 100], // highest, widest section
  [750, 1592, 66], // saddle
  [950, 1650, 86],
  [1150, 1700, 96],
  [1350, 1758, 78],
  [1510, 1810, 75],
  [1610, 1880, 65], // curve begins earlier
  [1660, 1980, 48], // sharp downward turn
  [1640, 2070, 35],
  [1570, 2130, 22],
  [1490, 2150, 5], // tapered southwestern tip
];

// Seeded random numbers, so the shape never changes between reloads.
export function mulberry32(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Catmull-Rom interpolation (smooth curve through the spine points).
function catmullRom(p0: number, p1: number, p2: number, p3: number, t: number) {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (
    2 * p1 +
    (-p0 + p2) * t +
    (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
    (-p0 + 3 * p1 - 3 * p2 + p3) * t3
  );
}

export function densify(points: SpinePoint[]): SpinePoint[] {
  const out: SpinePoint[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(i - 1, 0)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(i + 2, points.length - 1)];
    const dist = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const n = Math.max(1, Math.ceil(dist / STEP));
    for (let s = 0; s < n; s++) {
      const t = s / n;
      out.push([
        catmullRom(p0[0], p1[0], p2[0], p3[0], t),
        catmullRom(p0[1], p1[1], p2[1], p3[1], t),
        catmullRom(p0[2], p1[2], p2[2], p3[2], t),
      ]);
    }
  }
  out.push(points[points.length - 1]);
  return out;
}

export function buildRange(points: SpinePoint[]): Point[] {
  const rand = mulberry32(SEED);
  const samples = densify(points);
  const left: Point[] = [];
  const right: Point[] = [];

  samples.forEach(([x, y, hw], i) => {
    // Direction of travel along the spine, and its normal.
    const prev = samples[Math.max(i - 1, 0)];
    const next = samples[Math.min(i + 1, samples.length - 1)];
    const tx = next[0] - prev[0];
    const ty = next[1] - prev[1];
    const len = Math.hypot(tx, ty) || 1;
    const nx = -ty / len;
    const ny = tx / len;

    const edge = (side: 1 | -1, phase: number): Point => {
      const sway = Math.sin(i * 0.28 + phase) * SWAY;
      const jitter = (rand() - 0.5) * 2 * ROUGHNESS;
      const spur = rand() < SPUR_CHANCE ? 0.4 + rand() * SPUR_SIZE : 0;
      const offset = hw * Math.max(0.35, 1 + sway + jitter + spur);
      const slide = (rand() - 0.5) * STEP * 0.5; // slight shift along the spine
      return [
        Math.round(x + (tx / len) * slide + nx * offset * side),
        Math.round(y + (ty / len) * slide + ny * offset * side),
      ];
    };

    left.push(edge(1, SIDE_PHASE.west));
    right.push(edge(-1, SIDE_PHASE.east)); // different phase so the two sides don't mirror
  });

  // Walk down one side and back up the other to close the outline.
  return [...left, ...right.reverse()];
}

export const mountainRanges: GeographicArea[] = [
  {
    id: "dragon-spine-mountain-range",
    name: "Dragon Spine Range",
    type: "mountains",
    coordinates: buildRange(spine),
  },
];
