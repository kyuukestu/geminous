import type { Route, RouteSpec } from "@map/types/routes.ts";
import { ribbon, smoothPath } from "@map/data/geography/valleys.ts";
import { settlements } from "@map/data/settlements/index.ts"; // adjust to your settlements aggregator

type Pt = [number, number];

const settlementAt = (id: string): Pt => {
  const s = settlements.find((x) => x.id === id);
  if (!s) throw new Error(`Route refers to unknown settlement "${id}"`);
  return s.coordinates;
};

function buildRoute(spec: RouteSpec, seed: number): Route {
  const pts: Pt[] = [
    ...(spec.from ? [settlementAt(spec.from)] : []),
    ...(spec.via ?? []),
    ...(spec.to ? [settlementAt(spec.to)] : []),
  ];
  if (pts.length < 2) throw new Error(`Route "${spec.id}" needs at least two points`);
  return { ...spec, coordinates: ribbon(smoothPath(pts, 14), spec.width, seed, false) };
}

// Waypoints are in map units. The coordinate picker's "Map" mode gives them directly.
const SPECS: RouteSpec[] = [
  {
    id: "route-1",
    number: 1,
    name: "Silverrun Road",
    from: "seafare",
    to: "marisol",
    via: [[500, 366]],
    width: 70,
    biomes: ["grasslands", "rivers", "sea-shore"],
    levelRange: [2, 5],
    description: "The old trade road along the Silverrun.",
  },
];

export const routes: Route[] = SPECS.map((s, i) => buildRoute(s, 700 + i));
