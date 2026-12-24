import type { GeographicArea } from "@map/types/geographic-feature.ts";
import { densify, edgeEnvelope, spine } from "@map/data/geography/mountains.ts";
import { mulberry32 } from "@map/data/geography/terrain-utils.ts";

type Point = [number, number];

interface CapOptions {
  line: number; // half-width the range must exceed before snow appears
  range: number; // half-width gained between "first flecks" and "full cover"
  cover: number; // fraction of the mountain's width the cap can fill (keep under ~0.75)
  jagged: number; // random in-and-out of the cap's edge, as a fraction of its width
  noise: number; // wobble of the snowline, in half-width units
  seed: number;
}

const smoothstep = (t: number) => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

function buildCaps(o: CapOptions): Point[][] {
  const rand = mulberry32(o.seed);
  const samples = densify(spine);
  const n = samples.length;

  const caps: Point[][] = [];
  let left: Point[] = [];
  let right: Point[] = [];

  const flush = () => {
    if (left.length >= 4) caps.push([...left, ...right.reverse()]);
    left = [];
    right = [];
  };

  samples.forEach(([x, y, hw], i) => {
    const noisy = hw + (rand() - 0.5) * o.noise;
    const depth = smoothstep((noisy - o.line) / o.range);
    if (depth < 0.02) {
      flush();
      return;
    }

    // Same direction and normal as the mountain outline.
    const prev = samples[Math.max(i - 1, 0)];
    const next = samples[Math.min(i + 1, n - 1)];
    const tx = next[0] - prev[0];
    const ty = next[1] - prev[1];
    const len = Math.hypot(tx, ty) || 1;
    const nx = -ty / len;
    const ny = tx / len;

    // Built from the mountain's smooth envelope, so the cap stays inside the jagged edge.
    const reach = (side: "west" | "east") =>
      edgeEnvelope(hw, i, side) * o.cover * Math.pow(depth, 0.6) *
      (1 + (rand() - 0.5) * 2 * o.jagged);

    const w = reach("west");
    const e = reach("east");
    left.push([Math.round(x + nx * w), Math.round(y + ny * w)]);
    right.push([Math.round(x - nx * e), Math.round(y - ny * e)]);
  });
  flush();

  return caps;
}

const SNOW: CapOptions = { line: 66, range: 20, cover: 0.72, jagged: 0.18, noise: 10, seed: 31 };
const ICE: CapOptions = { line: 86, range: 12, cover: 0.45, jagged: 0.15, noise: 6, seed: 47 };

export const snowcaps: GeographicArea[] = buildCaps(SNOW).map((coordinates, k) => ({
  id: `dragon-spine-snow-${k}`,
  name: "Dragon Spine Snowcaps",
  type: "snow",
  coordinates,
}));

export const icecaps: GeographicArea[] = buildCaps(ICE).map((coordinates, k) => ({
  id: `dragon-spine-ice-${k}`,
  name: "Dragon Spine Glaciers",
  type: "ice",
  coordinates,
}));
