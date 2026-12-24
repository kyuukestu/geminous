import { densify, edgeEnvelope, spine } from "@map/data/geography/mountains.ts";

export type Point = [number, number];

export interface FlankBandOptions {
  side: "east" | "west";
  startX: number; // band begins where the spine passes this x
  endX?: number; // band ends here (default: end of the range)
  baseWidth: number; // minimum band width beyond the mountain edge
  widthPerHalfWidth: number; // extra width beside wider sections of range
  wobble: number; // 0..1, slow in-and-out variation of the outer edge
  phase: number; // shifts the wobble; change for a different shape
  ramp: number; // samples over which the band fades in and out
  tuck: number; // how far the band hides under the mountain edge (fraction of half-width)
  smoothing: number; // moving-average radius applied to the width
  rounding: number; // Chaikin passes; each one rounds the outline further
}

const smoothstep = (t: number) => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

function movingAverage(values: number[], radius: number): number[] {
  return values.map((_, i) => {
    let sum = 0;
    let count = 0;
    for (let j = Math.max(0, i - radius); j <= Math.min(values.length - 1, i + radius); j++) {
      sum += values[j];
      count++;
    }
    return sum / count;
  });
}

// Chaikin corner cutting on an open polyline; endpoints stay fixed.
export function chaikin(points: Point[], passes: number): Point[] {
  let pts = points;
  for (let k = 0; k < passes; k++) {
    const next: Point[] = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = pts[i];
      const [bx, by] = pts[i + 1];
      next.push(
        [0.75 * ax + 0.25 * bx, 0.75 * ay + 0.25 * by],
        [0.25 * ax + 0.75 * bx, 0.25 * ay + 0.75 * by],
      );
    }
    next.push(pts[pts.length - 1]);
    pts = next;
  }
  return pts;
}

function flankEdges(o: FlankBandOptions): { outer: Point[]; inner: Point[] } {
  const samples = densify(spine);
  const n = samples.length;

  const start = Math.max(0, samples.findIndex(([x]) => x >= o.startX));
  const endIdx = o.endX === undefined ? -1 : samples.findIndex(([x]) => x >= o.endX!);
  const end = endIdx === -1 ? n - 1 : endIdx;
  if (end <= start) return { outer: [], inner: [] };

  // Band width along the range: wider beside the wider sections, varying slowly.
  const raw: number[] = [];
  for (let i = start; i <= end; i++) {
    const hw = samples[i][2];
    const wobble = 1 +
      o.wobble *
        (0.6 * Math.sin(i * 0.09 + o.phase) + 0.4 * Math.sin(i * 0.21 + o.phase * 1.7));
    raw.push((o.baseWidth + hw * o.widthPerHalfWidth) * wobble);
  }
  const widths = movingAverage(raw, o.smoothing);

  const s = o.side === "east" ? 1 : -1;
  const outer: Point[] = [];
  const inner: Point[] = [];

  for (let i = start; i <= end; i++) {
    const [x, y, hw] = samples[i];
    const prev = samples[Math.max(i - 1, 0)];
    const next = samples[Math.min(i + 1, n - 1)];
    const tx = next[0] - prev[0];
    const ty = next[1] - prev[1];
    const len = Math.hypot(tx, ty) || 1;

    // Unit vector pointing away from the spine on this flank.
    const ox = (s * ty) / len;
    const oy = (-s * tx) / len;

    // At the ends the band shrinks to the (tucked) mountain edge and disappears under it.
    const taper = smoothstep(Math.min(i - start, end - i) / o.ramp);
    const offset = edgeEnvelope(hw, i, o.side) - o.tuck * hw + widths[i - start] * taper;

    outer.push([x + ox * offset, y + oy * offset]);
    inner.push([x, y]); // the spine itself is always under the mountain
  }

  return { outer: chaikin(outer, o.rounding), inner };
}

export function buildFlankBand(o: FlankBandOptions): Point[] {
  const { outer, inner } = flankEdges(o);
  return outer.length ? [...outer, ...inner.reverse()] : [];
}

// Just the smoothed outer edge, for regions that start where a band ends.
export function buildFlankOuterEdge(o: FlankBandOptions): Point[] {
  return flankEdges(o).outer;
}
