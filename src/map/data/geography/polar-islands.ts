import type { GeographicArea } from "@map/types/geographic-feature.ts";
import { mulberry32 } from "@map/data/geography/terrain-utils.ts";
import {
  distToEdges,
  ellipse,
  inside,
  ISLAND,
  type Point,
} from "@map/data/geography/island-geometry.ts";

// Map units. The island's northern tip is at about y = -780; floes and isles sit above it.
const ISLES: { name: string; c: Point; r: number }[] = [
  { name: "Frostholm", c: [560, -1010], r: 95 },
  { name: "Whitecap Isle", c: [150, -930], r: 60 },
  { name: "Rimeholt", c: [980, -905], r: 70 },
  { name: "Polar Islet", c: [1380, -780], r: 45 },
  { name: "Polar Islet", c: [-250, -760], r: 40 },
  { name: "Polar Islet", c: [330, -1130], r: 35 },
  { name: "Polar Islet", c: [820, -1190], r: 50 },
  { name: "Polar Islet", c: [1180, -1075], r: 30 },
  { name: "Polar Islet", c: [-60, -1050], r: 28 },
  { name: "Polar Islet", c: [1650, -960], r: 38 },
];

export const polarIslands: GeographicArea[] = ISLES.map((s, k) => ({
  id: `polar-isle-${k}`,
  name: s.name,
  type: "polar",
  coordinates: ellipse(s.c, s.r, s.r * 0.85, 500 + k, 0.35, 36),
}));

// Bare rock showing through on the bigger isles.
export const polarRocks: GeographicArea[] = ISLES.flatMap((s, k) =>
  s.r >= 50
    ? [{
      id: `polar-rock-${k}`,
      name: s.name,
      type: "rock",
      coordinates: ellipse(
        [s.c[0] + s.r * 0.15, s.c[1] - s.r * 0.1],
        s.r * 0.38,
        s.r * 0.28,
        600 + k,
        0.3,
        20,
      ),
    } as GeographicArea]
    : []
);

// Angular floes, denser close to the coast, never on land or on an isle.
function makeFloes(count: number): GeographicArea[] {
  const rand = mulberry32(77);
  const out: GeographicArea[] = [];
  for (let tries = 0; out.length < count && tries < 6000; tries++) {
    const p: Point = [-800 + rand() * 2850, -1320 + rand() * 970];
    const d = inside(p, ISLAND) ? 0 : distToEdges(p, ISLAND);
    if (d < 30) continue;
    if (ISLES.some((s) => Math.hypot(p[0] - s.c[0], p[1] - s.c[1]) < s.r + 25)) continue;
    if (rand() > Math.exp(-d / 450)) continue;

    const r = 7 + rand() ** 2 * 30;
    const n = 6 + Math.floor(rand() * 4);
    const rot = rand() * Math.PI * 2;
    const squash = 0.5 + rand() * 0.5;
    out.push({
      id: `ice-floe-${out.length}`,
      name: "Ice Floe",
      type: "floe",
      coordinates: Array.from({ length: n }, (_, k) => {
        const a = rot + (k / n) * Math.PI * 2;
        const rr = r * (0.65 + rand() * 0.5);
        return [
          Math.round(p[0] + Math.cos(a) * rr),
          Math.round(p[1] + Math.sin(a) * rr * squash),
        ] as Point;
      }),
    });
  }
  return out;
}

export const iceFloes = makeFloes(70);
