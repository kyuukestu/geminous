import type { GeographicArea } from "@map/types/geographic-feature.ts";
import { mulberry32 } from "@map/data/geography/terrain-utils.ts";
import {
  ellipse,
  organic,
  type Point,
  SCALE,
  toIslandPoint,
} from "@map/data/geography/island-geometry.ts";
import { ribbon, smoothPath } from "@map/data/geography/valleys.ts";

// The city's position, in map units. Used by settlements.ts too.
export const HOLLOWMERE: Point = [1322, -162];
const C = HOLLOWMERE;
const TAU = Math.PI * 2;

// The four water bodies around the city (reference-image px, as in island-terrain.ts).
// If you move them there, move them here too.
const WATER: Point[] = ([[705, 310], [775, 380], [830, 330], [760, 260]] as Point[]).map(
  toIslandPoint,
);

// ---------- Marsh and swamp core (control points in image px) ----------
const MARSH: Point[] = [
  [655, 310],
  [680, 285],
  [725, 262],
  [770, 245],
  [820, 255],
  [862, 282],
  [885, 320],
  [878, 365],
  [848, 398],
  [800, 412],
  [745, 405],
  [698, 385],
  [662, 350],
];
const CORE: Point[] = [
  [725, 300],
  [755, 275],
  [800, 280],
  [830, 305],
  [825, 345],
  [790, 368],
  [748, 360],
  [722, 335],
];

const regions: GeographicArea[] = [
  {
    id: "hollowmere-marsh",
    name: "The Hollowmere Marsh",
    type: "marsh",
    coordinates: organic(MARSH, 71, 10, 22, 2),
  },
  {
    id: "hollowmere-swamp",
    name: "The Drowned Heart",
    type: "swamp",
    coordinates: organic(CORE, 72, 6, 22, 2),
  },
  // A reedy fringe around Lake Cantara. The lake draws on top, so only the ring shows.
  {
    id: "cantara-marshes",
    name: "Cantara Marshes",
    type: "marsh",
    coordinates: ellipse(
      toIslandPoint([470, 310]),
      56 * SCALE * 1.35,
      38 * SCALE * 1.35,
      73,
      0.3,
      64,
    ),
  },
];

// ---------- Channels from each water body toward the city ----------
function channel(from: Point, seed: number, width: number): GeographicArea {
  const rand = mulberry32(seed);
  const dx = C[0] - from[0];
  const dy = C[1] - from[1];
  const d = Math.hypot(dx, dy);
  const ux = dx / d;
  const uy = dy / d;
  const end: Point = [C[0] - ux * 85, C[1] - uy * 85]; // stops at the edge of the city island
  const len = Math.hypot(end[0] - from[0], end[1] - from[1]);
  const side = rand() < 0.5 ? -1 : 1;
  const at = (t: number, off: number): Point => [
    from[0] + (end[0] - from[0]) * t + -uy * off,
    from[1] + (end[1] - from[1]) * t + ux * off,
  ];
  const path = smoothPath([from, at(0.33, side * len * 0.2), at(0.66, -side * len * 0.15), end], 8);
  return {
    id: `hollowmere-channel-${seed}`,
    name: "Marsh Channel",
    type: "channel",
    coordinates: ribbon(path, width, seed),
  };
}

const channels = WATER.map((w, k) => channel(w, 80 + k, 9));

// ---------- The city island ----------
const hummock: GeographicArea = {
  id: "hollowmere-island",
  name: "Hollowmere",
  type: "hummock",
  coordinates: ellipse(C, 78, 70, 74, 0.18, 40),
};

// ---------- The labyrinth ----------
const ROT = (14 * Math.PI) / 180;
const toWorld = (x: number, y: number): Point => [
  C[0] + x * Math.cos(ROT) - y * Math.sin(ROT),
  C[1] + x * Math.sin(ROT) + y * Math.cos(ROT),
];

let wallId = 0;
const wall = (a: Point, b: Point): GeographicArea => ({
  id: `labyrinth-wall-${wallId}`,
  name: "The Labyrinth",
  type: "labyrinth",
  coordinates: ribbon([a, b], 4, 200 + wallId++, false),
});

// A square ring of wall with a gap in one side (0 = top, 1 = right, 2 = bottom, 3 = left).
function ring(h: number, gapSide: number): GeographicArea[] {
  const corners: [number, number][] = [[-h, -h], [h, -h], [h, h], [-h, h]];
  const lerp = (a: [number, number], b: [number, number], t: number) =>
    toWorld(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t);
  return corners.flatMap((a, s) => {
    const b = corners[(s + 1) % 4];
    return s === gapSide
      ? [wall(lerp(a, b, 0), lerp(a, b, 0.38)), wall(lerp(a, b, 0.62), lerp(a, b, 1))]
      : [wall(lerp(a, b, 0), lerp(a, b, 1))];
  });
}

// A radial wall between two rings, at an angle in the labyrinth's own frame.
function spoke(deg: number, h0: number, h1: number): GeographicArea {
  const t = (deg * Math.PI) / 180;
  const k = Math.max(Math.abs(Math.cos(t)), Math.abs(Math.sin(t)));
  return wall(
    toWorld((Math.cos(t) * h0) / k, (Math.sin(t) * h0) / k),
    toWorld((Math.cos(t) * h1) / k, (Math.sin(t) * h1) / k),
  );
}

const labyrinth: GeographicArea[] = [
  ...ring(22, 2),
  ...ring(38, 0),
  ...ring(55, 3),
  spoke(35, 22, 38),
  spoke(150, 22, 38),
  spoke(250, 22, 38),
  spoke(80, 38, 55),
  spoke(200, 38, 55),
  spoke(320, 38, 55),
];

// ---------- Sunken ruins scattered through the marsh ----------
function scatterRuins(count: number): GeographicArea[] {
  const rand = mulberry32(88);
  const out: GeographicArea[] = [];
  for (let tries = 0; out.length < count && tries < 400; tries++) {
    const a = rand() * TAU;
    const r = 95 + rand() * 95;
    const p: Point = [C[0] + Math.cos(a) * r, C[1] + Math.sin(a) * r];
    if (WATER.some((w) => Math.hypot(p[0] - w[0], p[1] - w[1]) < 55)) continue;
    const half = (8 + rand() * 12) / 2;
    const ang = rand() * Math.PI;
    out.push({
      id: `hollowmere-ruin-${out.length}`,
      name: "Sunken Ruins",
      type: "ruins",
      coordinates: ribbon(
        [[p[0] - Math.cos(ang) * half, p[1] - Math.sin(ang) * half], [
          p[0] + Math.cos(ang) * half,
          p[1] + Math.sin(ang) * half,
        ]],
        4 + rand() * 4,
        90 + out.length,
        false,
      ),
    });
  }
  return out;
}

// In drawing order, bottom to top.
export const marshAreas: GeographicArea[] = [
  ...regions,
  ...channels,
  hummock,
  ...scatterRuins(10),
  ...labyrinth,
];
