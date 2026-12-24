import type { GeographicArea } from "@map/types/geographic-feature.ts";
import { buildRange } from "@map/data/geography/mountains.ts";
import { ribbon } from "@map/data/geography/valleys.ts";
import {
  coastBand,
  ellipse,
  islandSpine,
  keepInside,
  organic,
  type Point,
  SCALE,
  toIslandPoint,
} from "./island-geometry.ts";

// Everything below is in IMAGE pixels unless noted.

// ---------- Mountains ----------
export const islandMountains: GeographicArea[] = [
  {
    id: "northern-range",
    name: "Northern Range",
    type: "mountains",
    coordinates: keepInside(buildRange(islandSpine), 12),
  },
];

// ---------- North: snow at the coast, tundra behind it ----------
export const islandArctic: GeographicArea[] = [
  {
    id: "northern-tundra",
    name: "Northern Tundra",
    type: "arctic",
    coordinates: coastBand({
      from: 0,
      to: 35,
      southLimit: 300,
      base: 50,
      north: 300,
      noise: 0.18,
      taper: 4,
      seed: 11,
    }),
  },
];

export const islandSnow: GeographicArea[] = [
  {
    id: "northern-snowfields",
    name: "Northern Snowfields",
    type: "snow",
    coordinates: coastBand({
      from: 1,
      to: 34,
      southLimit: 280,
      base: 20,
      north: 110,
      noise: 0.3,
      taper: 3,
      seed: 12,
    }),
  },
];

// ---------- Forests (centre and south) ----------
const FORESTS = [
  {
    id: "western-forest",
    name: "Western Forest",
    seed: 41,
    control: [
      [165, 300],
      [215, 282],
      [268, 300],
      [302, 345],
      [330, 402],
      [362, 470],
      [384, 540],
      [398, 600],
      [378, 636],
      [330, 630],
      [288, 612],
      [254, 588],
      [236, 540],
      [218, 492],
      [172, 474],
      [132, 440],
      [128, 400],
      [150, 372],
      [150, 332],
    ] as Point[],
  },
  {
    id: "central-woods",
    name: "Central Woods",
    seed: 42,
    control: [[540, 388], [595, 368], [650, 380], [700, 415], [690, 465], [630, 492], [565, 478], [
      530,
      436,
    ]] as Point[],
  },
  {
    id: "southern-wood",
    name: "Southern Wood",
    seed: 43,
    control: [[440, 515], [485, 505], [520, 520], [510, 552], [478, 570], [450, 566], [
      436,
      540,
    ]] as Point[],
  },
];

export const islandForests: GeographicArea[] = FORESTS.map((f) => ({
  id: f.id,
  name: f.name,
  type: "forests",
  coordinates: organic(f.control, f.seed),
}));

// ---------- Lakes, ponds ----------
// A round-ish water body centred in image px; radii in image px.
const place = (c: Point, rx: number, ry: number, seed: number, irr = 0.2, points = 28): Point[] => {
  const centre = keepInside([toIslandPoint(c)], Math.max(rx, ry) * SCALE + 18)[0];
  return ellipse(centre, rx * SCALE, ry * SCALE, seed, irr, points);
};

// The largest lake in the region (about 40,000 map units², vs Sunmere's 25,000).
const LAKE_CENTER = toIslandPoint([470, 310]);
const LAKE = { rx: 56, ry: 38 };

const SMALL_LAKES: [number, number, number, number][] = [
  [250, 335, 13, 9],
  [610, 395, 15, 10],
  [705, 310, 12, 8],
  [330, 560, 11, 8],
];
const PONDS: [number, number, number][] = [
  [215, 232, 5],
  [270, 215, 5],
  [190, 418, 6],
  [560, 420, 6],
  [655, 452, 6],
  [775, 380, 6],
  [830, 330, 7],
  [510, 505, 7],
  [440, 575, 6],
  [300, 590, 5],
  [470, 190, 5],
  [760, 260, 5],
];

export const islandLakes: GeographicArea[] = [
  {
    id: "lake-dapsilis",
    name: "Lake Dapsilis",
    type: "lake",
    coordinates: ellipse(LAKE_CENTER, LAKE.rx * SCALE, LAKE.ry * SCALE, 6, 0.12, 64),
  },
  ...SMALL_LAKES.map(([x, y, rx, ry], k): GeographicArea => ({
    id: `island-lake-${k}`,
    name: "Small Lake",
    type: "lake",
    coordinates: place([x, y], rx, ry, 60 + k, 0.2, 36),
  })),
  ...PONDS.map(([x, y, r], k): GeographicArea => ({
    id: `island-pond-${k}`,
    name: "Pond",
    type: "lake",
    coordinates: place([x, y], r, r, 80 + k, 0.25, 20),
  })),
];

// ---------- The lake city (a Venice / Tenochtitlan blend) ----------
const polar = (c: Point, r: number, deg: number): Point => [
  c[0] + Math.cos((deg * Math.PI) / 180) * r,
  c[1] + Math.sin((deg * Math.PI) / 180) * r,
];

// dist and r are in image px, measured from the lake centre.
const ISLETS: { r: number; dist: number; deg: number }[] = [
  { r: 9, dist: 0, deg: 0 }, // the central island
  ...[15, 75, 135, 195, 255, 315].map((deg, k) => ({
    r: 4.5 + (k % 3) * 0.7,
    dist: 21 + (k % 2) * 2,
    deg,
  })),
  { r: 3, dist: 36, deg: 5 },
  { r: 3.4, dist: 34, deg: 190 },
  { r: 2.8, dist: 30, deg: 300 },
  { r: 3, dist: 29, deg: 120 },
];

// Shore landing points relative to the lake centre (image px), just past the water's edge.
const SHORES: [number, number][] = [[-66, 6], [6, 46], [64, -4]];

const causeways: GeographicArea[] = SHORES.map(([dx, dy], k) => {
  const start: Point = [LAKE_CENTER[0] + dx * SCALE, LAKE_CENTER[1] + dy * SCALE];
  const mid: Point = [(start[0] + LAKE_CENTER[0]) / 2, (start[1] + LAKE_CENTER[1]) / 2];
  return {
    id: `dapsilis-causeway-${k}`,
    name: "Dapsilis Causeway",
    type: "causeway",
    coordinates: ribbon([start, mid, LAKE_CENTER], 6, 300 + k, false),
  };
});

const cityIslets: GeographicArea[] = ISLETS.map((s, k) => ({
  id: `dapsilis-islet-${k}`,
  name: k === 0 ? "Dapsilis" : "Dapsilis Islets",
  type: "city",
  coordinates: ellipse(
    polar(LAKE_CENTER, s.dist * SCALE, s.deg),
    s.r * SCALE,
    s.r * SCALE,
    40 + k,
    0.22,
    20,
  ),
}));

export const cityAreas: GeographicArea[] = [...causeways, ...cityIslets];
