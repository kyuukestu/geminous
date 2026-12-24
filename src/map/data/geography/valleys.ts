import type { GeographicArea } from "@map/types/geographic-feature.ts";
import { densify, edgeEnvelope, spine, type SpinePoint } from "@map/data/geography/mountains.ts";
import { chaikin } from "@map/data/geography/flank-bands.ts";
import { mulberry32 } from "@map/data/geography/terrain-utils.ts";
import { islandSpine, type Point } from "@map/data/geography/island-geometry.ts";

const cr = (p0: number, p1: number, p2: number, p3: number, t: number) =>
  0.5 *
  (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t +
    (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);

// Smooth curve through control points, in any 2D space.
export function smoothPath(ctrl: Point[], step: number): Point[] {
  const out: Point[] = [];
  for (let i = 0; i < ctrl.length - 1; i++) {
    const p0 = ctrl[Math.max(i - 1, 0)];
    const p1 = ctrl[i];
    const p2 = ctrl[i + 1];
    const p3 = ctrl[Math.min(i + 2, ctrl.length - 1)];
    const n = Math.max(1, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
    for (let s = 0; s < n; s++) {
      const t = s / n;
      out.push([cr(p0[0], p1[0], p2[0], p3[0], t), cr(p0[1], p1[1], p2[1], p3[1], t)]);
    }
  }
  out.push(ctrl[ctrl.length - 1]);
  return out;
}

// A tapered strip along a path. `taper: false` gives a constant width (causeways).
export function ribbon(path: Point[], width: number, seed: number, taper = true): Point[] {
  const rand = mulberry32(seed);
  const n = path.length;
  const left: Point[] = [];
  const right: Point[] = [];
  path.forEach(([x, y], i) => {
    const a = path[Math.max(i - 1, 0)];
    const b = path[Math.min(i + 1, n - 1)];
    const tx = b[0] - a[0];
    const ty = b[1] - a[1];
    const len = Math.hypot(tx, ty) || 1;
    const t = n > 1 ? i / (n - 1) : 0;
    const w = (width / 2) *
      (taper ? Math.pow(Math.sin(Math.PI * t), 0.6) * (0.8 + rand() * 0.4) : 1);
    left.push([x + (-ty / len) * w, y + (tx / len) * w]);
    right.push([x - (-ty / len) * w, y - (tx / len) * w]);
  });
  const smooth = taper ? 1 : 0;
  return [...chaikin(left, smooth), ...chaikin(right, smooth).reverse()].map(([x, y]) =>
    [Math.round(x), Math.round(y)] as Point
  );
}

// ---------- Placing (u, v) on a range ----------
function prepare(points: SpinePoint[]) {
  const samples = densify(points);
  const cum = [0];
  for (let i = 1; i < samples.length; i++) {
    cum.push(
      cum[i - 1] + Math.hypot(samples[i][0] - samples[i - 1][0], samples[i][1] - samples[i - 1][1]),
    );
  }
  return { samples, cum, total: cum[cum.length - 1] };
}

function pointAt(s: ReturnType<typeof prepare>, u: number, v: number): Point {
  const n = s.samples.length;
  const target = Math.min(1, Math.max(0, u)) * s.total;
  let i = s.cum.findIndex((c) => c >= target);
  i = i === -1 ? n - 1 : Math.max(1, i);
  const f = (target - s.cum[i - 1]) / (s.cum[i] - s.cum[i - 1] || 1);
  const [x0, y0, h0] = s.samples[i - 1];
  const [x1, y1, h1] = s.samples[i];
  const x = x0 + (x1 - x0) * f;
  const y = y0 + (y1 - y0) * f;
  const hw = h0 + (h1 - h0) * f;
  const a = s.samples[Math.max(i - 2, 0)];
  const b = s.samples[Math.min(i + 1, n - 1)];
  const tx = b[0] - a[0];
  const ty = b[1] - a[1];
  const len = Math.hypot(tx, ty) || 1;
  const off = v * edgeEnvelope(hw, i, v >= 0 ? "west" : "east");
  return [x + (-ty / len) * off, y + (tx / len) * off];
}

export interface ValleySpec {
  id: string;
  name: string;
  width: number; // widest point, in map units
  path: [u: number, v: number][];
  seed?: number;
}

export function buildValleys(rangePoints: SpinePoint[], specs: ValleySpec[]): GeographicArea[] {
  const s = prepare(rangePoints);
  return specs.map((v, k) => ({
    id: v.id,
    name: v.name,
    type: "valley",
    coordinates: ribbon(
      smoothPath(v.path, 0.012).map(([u, vv]) => pointAt(s, u, vv)),
      v.width,
      v.seed ?? 100 + k,
    ),
  }));
}

// ---------- Dragon Spine ----------
// u: 0.35 = first massif (x≈150), 0.49 = highest section (x≈550), 0.56 = saddle,
// 0.70 = second massif (x≈1150), 0.87 = the southern bend.
// Cross valleys on the northeast flank (negative v) sit at 0.515 / 0.737 / 0.868,
// directly above the three rivers' sources.
const DRAGON: ValleySpec[] = [
  {
    id: "dragon-vale-1",
    name: "Westfold Vale",
    width: 30,
    path: [[0.27, 0.5], [0.34, 0.58], [0.42, 0.46], [0.49, 0.52]],
  },
  {
    id: "dragon-vale-2",
    name: "Highwater Vale",
    width: 28,
    path: [[0.52, -0.48], [0.6, -0.55], [0.68, -0.42], [0.76, -0.5]],
  },
  {
    id: "dragon-vale-3",
    name: "Southreach Vale",
    width: 24,
    path: [[0.8, 0.4], [0.86, 0.5], [0.93, 0.38]],
  },
  {
    id: "dragon-cross-e1",
    name: "Silverrun Gorge",
    width: 26,
    path: [[0.51, -0.1], [0.515, -0.45], [0.522, -0.85]],
  },
  {
    id: "dragon-cross-e2",
    name: "Amberflow Gorge",
    width: 28,
    path: [[0.735, -0.1], [0.737, -0.5], [0.745, -0.85]],
  },
  {
    id: "dragon-cross-e3",
    name: "Sunrun Gorge",
    width: 24,
    path: [[0.865, -0.1], [0.868, -0.45], [0.875, -0.85]],
  },
  {
    id: "dragon-cross-w1",
    name: "Dry Gully",
    width: 22,
    path: [[0.3, 0.1], [0.29, 0.5], [0.285, 0.85]],
  },
  {
    id: "dragon-cross-w2",
    name: "Dry Gully",
    width: 24,
    path: [[0.4, 0.1], [0.395, 0.5], [0.39, 0.85]],
  },
  {
    id: "dragon-cross-w3",
    name: "Dry Gully",
    width: 22,
    path: [[0.62, 0.1], [0.615, 0.45], [0.61, 0.85]],
  },
];

// ---------- Northern Island range ----------
const ISLAND_RANGE: ValleySpec[] = [
  {
    id: "north-vale-1",
    name: "Ashen Vale",
    width: 20,
    path: [[0.28, 0.5], [0.36, 0.56], [0.46, 0.45], [0.56, 0.5]],
  },
  {
    id: "north-vale-2",
    name: "Greywater Vale",
    width: 18,
    path: [[0.64, -0.5], [0.74, -0.55], [0.86, -0.42]],
  },
  {
    id: "north-cross-1",
    name: "Cross Vale",
    width: 16,
    path: [[0.18, 0.1], [0.2, 0.45], [0.23, 0.82]],
  },
  {
    id: "north-cross-2",
    name: "Cross Vale",
    width: 16,
    path: [[0.7, -0.1], [0.69, -0.45], [0.68, -0.82]],
  },
];

export const valleys: GeographicArea[] = [
  ...buildValleys(spine, DRAGON),
  ...buildValleys(islandSpine, ISLAND_RANGE),
];
