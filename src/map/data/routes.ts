import type { Leg, LegSpec, Route, RouteSpec } from "@map/types/routes.ts";
import type { Zone } from "@map/types/zones.ts";
import { ribbon, smoothPath } from "@map/data/geography/valleys.ts";
import { inside, ISLAND } from "@map/data/geography/island-geometry.ts";
import { areas } from "./areas.ts";
import { settlements } from "@map/data/settlements/index.ts"; // adjust to your settlements aggregator

type Pt = [number, number];

const areaById = new Map(areas.map((a) => [a.id, a]));

const settlementAt = (id: string): Pt => {
  const s = settlements.find((x) => x.id === id);
  if (!s) throw new Error(`Route refers to unknown settlement "${id}"`);
  return s.coordinates;
};

const nearestIndex = (path: Pt[], p: Pt) => {
  let best = 0;
  let bestD = Infinity;
  path.forEach(([x, y], i) => {
    const d = Math.hypot(x - p[0], y - p[1]);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  });
  return best;
};

function legZone(
  routeId: string,
  spec: LegSpec,
  i: number,
  region: "north" | "south",
  fallbackName: string,
): Zone {
  const id = `${routeId}:leg${i + 1}`;
  if (spec.area) {
    const a = areaById.get(spec.area);
    if (!a) throw new Error(`Leg ${i + 1} of "${routeId}" refers to unknown area "${spec.area}"`);
    // A child zone: same biomes, weather and region as the area, but its own smaller subset.
    return {
      ...a,
      id,
      kind: "leg",
      parent: a.id,
      size: spec.size,
      pinEncounters: [...(a.pinEncounters ?? []), ...(spec.pinEncounters ?? [])],
      excludeEncounters: [...(a.excludeEncounters ?? []), ...(spec.excludeEncounters ?? [])],
    };
  }
  if (!spec.biomes?.length) throw new Error(`Leg ${i + 1} of "${routeId}" needs an area or biomes`);
  return {
    id,
    kind: "leg",
    name: spec.name ?? fallbackName,
    biomes: spec.biomes,
    weather: spec.weather,
    region: spec.region ?? region,
    size: spec.size,
    levelRange: spec.levelRange,
    pinEncounters: spec.pinEncounters,
    excludeEncounters: spec.excludeEncounters,
    extraEncounters: spec.extraEncounters,
  };
}

function buildRoute(spec: RouteSpec, seed: number): Route {
  // Control points: start, each leg's waypoints, end. `cuts` marks where each leg begins.
  const ctrl: Pt[] = [settlementAt(spec.from)];
  const cuts = [0];
  spec.legs.forEach((leg, i) => {
    ctrl.push(...(leg.via ?? []));
    if (i < spec.legs.length - 1) {
      if (!leg.via?.length) {
        throw new Error(
          `Leg ${i + 1} of "${spec.id}" needs a via point: it marks where the next leg starts`,
        );
      }
      cuts.push(ctrl.length - 1);
    }
  });
  ctrl.push(settlementAt(spec.to));
  cuts.push(ctrl.length - 1);

  // Smooth the whole route once, then cut it at the boundaries so legs join without a kink.
  const full = smoothPath(ctrl, 14);
  const idx = cuts.map((c) => nearestIndex(full, ctrl[c]));

  const legs: Leg[] = spec.legs.map((ls, i) => {
    const path = full.slice(idx[i], idx[i + 1] + 1);
    const mid = path[Math.floor(path.length / 2)];
    const region = inside(mid, ISLAND) ? "north" : "south";
    const zone = legZone(spec.id, ls, i, region, `${spec.name}, leg ${i + 1}`);
    return {
      index: i,
      name: ls.name ?? zone.name,
      zone,
      areaId: ls.area,
      levelRange: ls.levelRange ?? zone.levelRange,
      extraEncounters: ls.extraEncounters,
      excludeEncounters: ls.excludeEncounters,
      coordinates: ribbon(path, spec.width, seed + i, false),
    };
  });

  return {
    id: spec.id,
    name: spec.name,
    number: spec.number,
    description: spec.description,
    encounterChance: spec.encounterChance,
    legs,
  };
}

// Waypoints are in map units. Check them with the coordinate picker.
const SPECS: RouteSpec[] = [
  {
    id: "route-1",
    number: 1,
    name: "Silverrun Road",
    from: "seafare",
    to: "marisol",
    width: 7,
    description: "The old trade road along the Silverrun.",
    legs: [
      {
        name: "Route 1: Forest",
        biomes: ["forests", "ponds"],
        levelRange: [2, 4],
        via: [[360, 361]],
      },
      {
        name: "Route 1: Grassland + River Crossing",
        biomes: ["grasslands", "rivers"],
        levelRange: [3, 5],
        via: [[580, 260]],
      },
      {
        name: "Route 1: Grassland",
        biomes: ["grasslands", "rivers"],
        levelRange: [3, 5],
        via: [[592, -51]],
      },
      {
        name: "Route 1: Forest + Lake",
        biomes: ["grasslands", "lakes"],
        levelRange: [3, 5],
        via: [[585, -121]],
      },
    ],
  },
  {
    id: "route-2",
    number: 2,
    name: "Meadowbrook Way",
    from: "marisol",
    to: "petrichor",
    width: 7,
    legs: [
      {
        name: "Open Meadows",
        biomes: ["grasslands", "sub-alpine-forest", "rivers", "glacial-water"],
        levelRange: [4, 6],
        via: [[891, -212]],
      },
      {
        name: "Brookside Woods",
        biomes: ["sub-alpine-forest"],
        levelRange: [5, 8],
        via: [[1070, -201]],
      },
      {
        name: "Brookside Woods",
        biomes: ["wetland", "swamps", "lakes"],
        levelRange: [5, 8],
        via: [[1243, -173]],
      },
    ],
  },
];

export const routes: Route[] = SPECS.map((s, i) => buildRoute(s, 700 + i * 10));

export const routesThrough = (areaId: string) =>
  routes.filter((r) => r.legs.some((l) => l.areaId === areaId));
