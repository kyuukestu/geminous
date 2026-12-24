import { northernIsland, SCALE, toIslandPoint } from "@map/data/landmasses/northern-island.ts";
import { chaikin, type Point } from "@map/data/geography/flank-bands.ts";
import { mulberry32 } from "@map/data/geography/terrain-utils.ts";
import type { SpinePoint } from "@map/data/geography/mountains.ts";

export type { Point };
export { SCALE, toIslandPoint };

export const ISLAND = northernIsland.coordinates as Point[];
export const ISLAND_ANCHOR: Point = toIslandPoint([400, 420]); // safely inland

const smoothstep = (t: number) => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

// ---------- Inside / outside tests ----------
export function inside(p: Point, poly: Point[] = ISLAND): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

export function distToEdges(p: Point, poly: Point[] = ISLAND): number {
  let best = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const [ax, ay] = poly[i];
    const [bx, by] = poly[(i + 1) % poly.length];
    const dx = bx - ax;
    const dy = by - ay;
    const t = Math.max(
      0,
      Math.min(1, ((p[0] - ax) * dx + (p[1] - ay) * dy) / (dx * dx + dy * dy || 1)),
    );
    best = Math.min(best, Math.hypot(p[0] - (ax + t * dx), p[1] - (ay + t * dy)));
  }
  return best;
}

// Pulls any point that is outside the island, or closer than `margin` to the
// coast, toward the island's middle until it is clear of the coast.
export function keepInside(points: Point[], margin = 20): Point[] {
  return points.map(([x, y]) => {
    let p: Point = [x, y];
    for (let k = 0; k < 80 && !(inside(p) && distToEdges(p) >= margin); k++) {
      p = [p[0] + (ISLAND_ANCHOR[0] - p[0]) * 0.05, p[1] + (ISLAND_ANCHOR[1] - p[1]) * 0.05];
    }
    return [Math.round(p[0]), Math.round(p[1])] as Point;
  });
}

// ---------- Shapes ----------
function chaikinClosed(pts: Point[], passes: number): Point[] {
  let p = pts;
  for (let k = 0; k < passes; k++) {
    const next: Point[] = [];
    for (let i = 0; i < p.length; i++) {
      const [ax, ay] = p[i];
      const [bx, by] = p[(i + 1) % p.length];
      next.push([0.75 * ax + 0.25 * bx, 0.75 * ay + 0.25 * by], [
        0.25 * ax + 0.75 * bx,
        0.25 * ay + 0.75 * by,
      ]);
    }
    p = next;
  }
  return p;
}

// A rounded, slightly ragged region from a few control points in IMAGE pixels.
export function organic(
  control: Point[],
  seed: number,
  jitter = 8,
  margin = 22,
  passes = 2,
): Point[] {
  const rand = mulberry32(seed);
  const rounded = chaikinClosed(control.map(toIslandPoint), passes);
  return keepInside(
    rounded.map(([x, y]) =>
      [x + (rand() - 0.5) * 2 * jitter, y + (rand() - 0.5) * 2 * jitter] as Point
    ),
    margin,
  );
}

// Irregular ellipse in MAP units (lakes, islets, craters).
export function ellipse(
  center: Point,
  rx: number,
  ry: number,
  seed: number,
  irr = 0.12,
  points = 48,
): Point[] {
  const rand = mulberry32(seed);
  const ph = [rand() * 6.283, rand() * 6.283, rand() * 6.283];
  return Array.from({ length: points }, (_, k) => {
    const a = (k / points) * Math.PI * 2;
    const m = 1 +
      irr *
        (0.55 * Math.sin(2 * a + ph[0]) + 0.3 * Math.sin(3 * a + ph[1]) +
          0.15 * Math.sin(5 * a + ph[2]));
    return [
      Math.round(center[0] + Math.cos(a) * rx * m),
      Math.round(center[1] + Math.sin(a) * ry * m),
    ] as Point;
  });
}

// ---------- Bands that hug part of the coast ----------
const ORIENT = Math.sign(
  ISLAND.reduce((s, [x1, y1], i) => {
    const [x2, y2] = ISLAND[(i + 1) % ISLAND.length];
    return s + (x1 * y2 - x2 * y1);
  }, 0),
) || 1;
const TOP_Y = Math.min(...ISLAND.map(([, y]) => y));

const movingAverage = (v: number[], r: number) =>
  v.map((_, i) => {
    const s = v.slice(Math.max(0, i - r), i + r + 1);
    return s.reduce((a, b) => a + b, 0) / s.length;
  });

export interface CoastBandOptions {
  from: number; // first coast vertex (same index as in `traced`)
  to: number; // last coast vertex
  southLimit: number; // image y below which the band vanishes
  base: number; // inland reach near the southern limit (map units)
  north: number; // extra reach at the island's northernmost point
  noise: number; // 0..1 random variation of the reach
  taper: number; // vertices over which the band fades in and out at its ends
  seed: number;
  inset?: number; // keeps the outer edge this far off the coastline stroke
}

export function coastBand(o: CoastBandOptions): Point[] {
  const rand = mulberry32(o.seed);
  const idx = Array.from({ length: o.to - o.from + 1 }, (_, k) => o.from + k);
  const n = idx.length;
  const bottom = toIslandPoint([0, o.southLimit])[1];
  const inset = o.inset ?? 3;

  const raw = idx.map((i) => {
    const nn = Math.min(1, Math.max(0, (bottom - ISLAND[i][1]) / (bottom - TOP_Y)));
    const wobble = 1 + (rand() - 0.5) * 2 * o.noise;
    return (o.base + o.north * Math.pow(nn, 0.8)) * smoothstep(nn / 0.2) * wobble;
  });
  const width = movingAverage(raw, 2).map((w, k) =>
    w * smoothstep(Math.min(k, n - 1 - k) / o.taper)
  );

  const outer: Point[] = [];
  const inner: Point[] = [];
  idx.forEach((i, k) => {
    const a = ISLAND[idx[Math.max(k - 2, 0)]];
    const b = ISLAND[idx[Math.min(k + 2, n - 1)]];
    const tx = b[0] - a[0];
    const ty = b[1] - a[1];
    const len = Math.hypot(tx, ty) || 1;
    const nx = (-ty / len) * ORIENT; // inward normal
    const ny = (tx / len) * ORIENT;
    const [x, y] = ISLAND[i];
    outer.push([x + nx * inset, y + ny * inset]);
    inner.push([x + nx * (inset + width[k]), y + ny * (inset + width[k])]);
  });

  const safe = keepInside(inner, 0);
  return [
    ...outer.map(([x, y]) => [Math.round(x), Math.round(y)] as Point),
    ...chaikin(safe, 2).reverse().map(([x, y]) => [Math.round(x), Math.round(y)] as Point),
  ];
}

// ---------- The island's mountain range (centerline in IMAGE px, half-width in image px) ----------
export const islandSpine: SpinePoint[] = (
  [
    [372, 188, 16],
    [352, 228, 26],
    [338, 270, 34],
    [342, 318, 40],
    [358, 362, 46], // widest point: the volcano sits here
    [385, 410, 38],
    [418, 455, 30],
    [452, 492, 18],
  ] as const
).map(([x, y, hw]) => {
  const [mx, my] = toIslandPoint([x, y]);
  return [mx, my, Math.round(hw * SCALE)] as SpinePoint;
});
