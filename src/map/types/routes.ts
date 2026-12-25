import type { BiomeId } from "./biomes.ts";
import type { Encounter } from "./encounters.ts";

type Pt = [number, number];

// What you write by hand.
export interface RouteSpec {
  id: string;
  name: string;
  number?: number;
  from?: string; // settlement id: the path starts at its coordinates
  to?: string; // settlement id: the path ends there
  via?: Pt[]; // waypoints in map [x, y], from the coordinate picker
  width: number; // corridor width in map units
  biomes: BiomeId[];
  levelRange?: [number, number];
  description?: string;
  extraEncounters?: Encounter[]; // one-offs that belong to this route only
  excludeEncounters?: string[]; // pokemon ids this route does not get from its biomes
  encounterChance?: number; // % chance that arriving triggers an encounter. Default 100.
  region?: "north" | "south"; // which landmass the route is on, used to filter region-locked Pokémon
}

// What the map uses.
export interface Route extends RouteSpec {
  coordinates: Pt[]; // the shaded polygon
}
