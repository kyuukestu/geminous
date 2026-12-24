import { densify, spine } from "@map/data/geography/mountains.ts";
import type { Point } from "@map/data/geography/flank-bands.ts";
export type { Point };

export function mulberry32(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const spineSamples: Point[] = densify(spine).map(([x, y]) => [x, y]);

// Index of the first spine sample at or past x. Valid up to x ~1600, because the
// spine turns back west after the bend.
const indexAtX = (x: number) => {
  const i = spineSamples.findIndex(([sx]) => sx >= x);
  return i === -1 ? spineSamples.length - 1 : i;
};

export const spineAt = (x: number): Point => spineSamples[indexAtX(x)];

// Spine samples from `fromX` to `toX` (or to the tip, around the bend).
export function spineSlice(fromX: number, toX?: number): Point[] {
  const start = indexAtX(fromX);
  const end = toX === undefined ? spineSamples.length - 1 : indexAtX(toX);
  return spineSamples.slice(start, end + 1);
}

// A point `offset` units from the spine, on the east/northeast flank.
// Handy for river sources, which should start inside the rainforest.
export function fromSpine(x: number, offset: number): Point {
  const i = indexAtX(x);
  const [sx, sy] = spineSamples[i];
  const [px, py] = spineSamples[Math.max(i - 1, 0)];
  const [nx, ny] = spineSamples[Math.min(i + 1, spineSamples.length - 1)];
  const tx = nx - px;
  const ty = ny - py;
  const len = Math.hypot(tx, ty) || 1;
  return [Math.round(sx + (ty / len) * offset), Math.round(sy - (tx / len) * offset)];
}

// A smooth, slightly irregular round shape (lakes, wetlands).
export function blob(
  center: Point,
  radius: number,
  seed: number,
  irregularity = 0.18,
  points = 48,
): Point[] {
  const rand = mulberry32(seed);
  const ph = [rand() * 6.283, rand() * 6.283, rand() * 6.283];
  return Array.from({ length: points }, (_, k) => {
    const a = (k / points) * Math.PI * 2;
    const r = radius *
      (1 +
        irregularity *
          (0.55 * Math.sin(2 * a + ph[0]) +
            0.3 * Math.sin(3 * a + ph[1]) +
            0.15 * Math.sin(5 * a + ph[2])));
    return [Math.round(center[0] + Math.cos(a) * r), Math.round(center[1] + Math.sin(a) * r)];
  });
}
