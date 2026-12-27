import type { Area, AreaSpec } from "../types/zones.ts";
import type { Route } from "../types/routes.ts";
import { TERRAIN } from "./geography/terrain-index.ts";
import { inside, ISLAND, type Point } from "./geography/island-geometry.ts";
import { landmasses } from "@map/data/landmasses/index.ts";
import { CUSTOM_AREAS } from "./custom-areas.ts";

const CONTINENT = landmasses.find((l) => l.id === "southern-continent")!.coordinates as Point[];

const centroid = (poly: Point[]): Point => [
  poly.reduce((s, p) => s + p[0], 0) / poly.length,
  poly.reduce((s, p) => s + p[1], 0) / poly.length,
];

// Which landmass a point is on. Open sea returns undefined, so no region filter applies.
const landmassOf = (p: Point): "north" | "south" | undefined =>
  inside(p, ISLAND) ? "north" : inside(p, CONTINENT) ? "south" : undefined;

function buildArea(s: AreaSpec): Area {
  const shapes: Point[][] = [
    ...(s.terrain ?? []).map((id) => {
      const t = TERRAIN.get(id);
      if (!t) throw new Error(`Area "${s.id}" refers to unknown terrain "${id}"`);
      return t.coordinates as Point[];
    }),
    ...(s.shapes ?? []),
  ];
  if (!shapes.length) throw new Error(`Area "${s.id}" needs terrain ids or shapes`);

  if (s.sea && import.meta.env.DEV) {
    const bad = shapes.flat().filter((p) => inside(p, ISLAND) || inside(p, CONTINENT));
    if (bad.length) console.warn(`Sea area "${s.name}" has ${bad.length} vertices on land:`, bad);
  }

  // A centroid can fall in a bay on odd shapes; set `region` explicitly there.
  const region = s.sea ? s.region : s.region ?? landmassOf(centroid(shapes[0]));
  return { ...s, kind: "area", terrain: s.terrain ?? [], region, shapes };
}

const SPECS: AreaSpec[] = [
  ...CUSTOM_AREAS,
  // ----- Southern Continent -----
  {
    id: "dragon-spine",
    name: "Dragon Spine Range",
    terrain: ["dragon-spine-mountain-range"],
    biomes: ["mountains", "valleys", "caves", "hills", "arctic-mountains"],
    weather: ["thunderstorm"],
    levelRange: [18, 28],
    size: 90,
    description: "The mountain wall that splits the wet east from the dry west.",
  },
  {
    id: "dragon-rainforest",
    name: "Dragon Spine Rainforest",
    terrain: ["dragon-spine-rainforest"],
    biomes: ["rain-forests", "jungles", "rivers"],
    levelRange: [14, 22],
    size: 65,
  },
  {
    id: "dragon-drylands",
    name: "Dragon Spine Drylands",
    terrain: ["dragon-spine-drylands"],
    biomes: ["steppes", "hills", "savannas"],
    levelRange: [14, 20],
    size: 55,
  },
  {
    id: "southern-desert",
    name: "The Southern Desert",
    terrain: ["southern-desert"],
    biomes: ["desert", "ruins", "caves"],
    levelRange: [16, 26],
    size: 70,
  },
  {
    id: "great-meadows",
    name: "The Great Meadows",
    terrain: ["great-plains-meadows"],
    biomes: ["grasslands", "rivers", "ponds", "forests"],
    levelRange: [3, 12],
    size: 85,
  },
  {
    id: "golden-savanna",
    name: "The Golden Savanna",
    terrain: ["great-plains-savanna"],
    biomes: ["savannas", "grasslands", "rivers", "lakes"],
    levelRange: [8, 16],
    size: 75,
  },
  {
    id: "eastern-steppe",
    name: "The Eastern Steppe",
    terrain: ["great-plains-steppe"],
    biomes: ["steppes", "hills", "lakes"],
    levelRange: [12, 20],
    size: 60,
  },
  // ----- Northern Island -----
  {
    id: "western-forest",
    name: "The Western Forest",
    terrain: ["western-forest"],
    biomes: ["forests", "sub-alpine-forest", "ponds", "lakes"],
    levelRange: [20, 30],
    size: 95,
  },
  {
    id: "central-woods",
    name: "The Central Woods",
    terrain: ["central-woods"],
    biomes: ["forests", "ponds"],
    levelRange: [20, 28],
    size: 60,
  },
  {
    id: "southern-wood",
    name: "The Southern Wood",
    terrain: ["southern-wood"],
    biomes: ["forests", "sea-shore"],
    levelRange: [18, 26],
    size: 50,
  },
  {
    id: "hollowmere",
    name: "The Hollowmere Marsh",
    terrain: ["hollowmere-marsh", "hollowmere-swamp"],
    biomes: ["swamps", "wetland", "ruins", "ponds"],
    levelRange: [22, 32],
    size: 70,
  },
  {
    id: "northern-range",
    name: "The Northern Range",
    terrain: ["northern-range"],
    biomes: ["mountains", "valleys", "caves", "hills"],
    levelRange: [22, 30],
    size: 70,
  },
  {
    id: "mount-cinder",
    name: "Mount Cinder",
    terrain: ["volcano-ash", "volcano-cone"],
    biomes: ["volcanos", "heated-cave", "mountains"],
    levelRange: [24, 32],
    size: 50,
  },
  {
    id: "northern-tundra",
    name: "The Northern Tundra",
    terrain: ["northern-tundra"],
    biomes: ["tundra", "arctic-mountains", "glacial-water", "ice-caves"],
    levelRange: [22, 30],
    size: 60,
  },
];

export const areas: Area[] = SPECS.map(buildArea);

// Opens an area in the route dialog: a one-leg stand-in route.
const standIns = new Map<string, Route>();
export function areaAsRoute(a: Area): Route {
  let r = standIns.get(a.id);
  if (!r) {
    r = {
      id: `area:${a.id}`,
      kind: "area",
      name: a.name,
      description: a.description,
      legs: [{
        index: 0,
        name: a.name,
        zone: a,
        areaId: a.id,
        levelRange: a.levelRange,
        coordinates: [],
      }],
    };
    standIns.set(a.id, r);
  }
  return r;
}
