import type { GeographicArea, GeographicLine } from "@map/types/geographic-feature.ts";
import { densify } from "@map/data/geography/mountains.ts";
import { blob, fromSpine, mulberry32, type Point } from "@map/data/geography/terrain-utils.ts";

// ---------- Lakes and the wetlands around them ----------
interface LakeSpec {
  id: string;
  name: string;
  center: Point;
  radius: number;
  marsh: number; // wetland radius as a multiple of the lake radius
  seed: number;
}

const LAKES: LakeSpec[] = [
  { id: "mirror-lake", name: "Mirror Lake", center: [745, 1060], radius: 55, marsh: 2.0, seed: 3 },
  {
    id: "goldwater",
    name: "Goldwater Lake",
    center: [1380, 1000],
    radius: 80,
    marsh: 1.8,
    seed: 5,
  },
  { id: "reedmere", name: "Reedmere", center: [1290, 760], radius: 45, marsh: 2.0, seed: 8 },
  { id: "sunmere", name: "Sunmere", center: [1700, 1150], radius: 90, marsh: 1.7, seed: 11 },
  { id: "dustwater", name: "Dustwater", center: [2150, 1300], radius: 70, marsh: 1.4, seed: 14 }, // steppe: little marsh
];

export const lakes: GeographicArea[] = LAKES.map((l) => ({
  id: l.id,
  name: l.name,
  type: "lake",
  coordinates: blob(l.center, l.radius, l.seed, 0.15),
}));

export const wetlands: GeographicArea[] = LAKES.map((l) => ({
  id: `${l.id}-wetlands`,
  name: `${l.name} Wetlands`,
  type: "wetland",
  coordinates: blob(l.center, l.radius * l.marsh, l.seed + 100, 0.3),
}));

// ---------- Rivers ----------
const MEANDER = 35; // sideways wander, in map units
const ENDS = 6; // samples over which the wander fades at each end, so mouths stay on the coast

const smoothstep = (t: number) => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

export function buildRiver(waypoints: Point[], seed: number, meander = MEANDER): Point[] {
  const rand = mulberry32(seed);
  const p1 = rand() * 6.283;
  const p2 = rand() * 6.283;
  const path = densify(waypoints.map(([x, y]): [number, number, number] => [x, y, 0]));
  const n = path.length;

  return path.map(([x, y], i) => {
    const [px, py] = path[Math.max(i - 1, 0)];
    const [qx, qy] = path[Math.min(i + 1, n - 1)];
    const tx = qx - px;
    const ty = qy - py;
    const len = Math.hypot(tx, ty) || 1;
    const taper = smoothstep(Math.min(i, n - 1 - i) / ENDS);
    const off = meander * taper * (0.6 * Math.sin(i * 0.22 + p1) + 0.4 * Math.sin(i * 0.55 + p2));
    return [Math.round(x - (ty / len) * off), Math.round(y + (tx / len) * off)] as Point;
  });
}

// Each river starts inside the rainforest (fromSpine), passes through its lakes,
// and ends on a vertex of the continent's north coast.
export const rivers: GeographicLine[] = [
  {
    id: "silverrun",
    name: "Silverrun River",
    type: "river",
    coordinates: buildRiver(
      [fromSpine(620, 190), [700, 1220], [745, 1060], [790, 900], [800, 780], [830, 690]],
      2,
    ),
  },
  {
    id: "amberflow",
    name: "Amberflow River",
    type: "river",
    coordinates: buildRiver(
      [fromSpine(1250, 220), [1340, 1280], [1380, 1000], [1330, 880], [1290, 760], [1260, 640], [
        1245,
        520,
      ]],
      4,
    ),
  },
  {
    id: "sunrun",
    name: "Sunrun River",
    type: "river",
    coordinates: buildRiver(
      [fromSpine(1600, 200), [1750, 1500], [1700, 1150], [1730, 850], [1760, 650], [1835, 505]],
      6,
    ),
  },
  {
    id: "dustwater-creek",
    name: "Dustwater Creek",
    type: "river",
    coordinates: buildRiver(
      [[2150, 1780], [2200, 1550], [2150, 1300], [2100, 1050], [2090, 800], [2030, 580]],
      9,
    ),
  },
];
