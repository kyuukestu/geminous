import type { Encounter } from "@map/types/encounters.ts";
import type { Zone, ZoneSpec } from "@map/types/zones.ts";

type Pt = [number, number];

export interface LegSpec extends Partial<ZoneSpec> {
  name?: string;
  area?: string; // an area id. The leg then uses that area's biomes, weather and subset.
  via?: Pt[]; // waypoints in map [x, y]. The LAST one is where the next leg starts.
}

export interface RouteSpec {
  id: string;
  name: string;
  number?: number;
  from: string; // settlement ids
  to: string;
  width: number;
  description?: string;
  encounterChance?: number;
  legs: LegSpec[];
}

export interface Leg {
  index: number;
  name: string;
  zone: Zone; // shared between routes when the leg uses an area
  areaId?: string;
  levelRange?: [number, number];
  extraEncounters?: Encounter[]; // this leg only
  excludeEncounters?: string[]; // this leg only
  coordinates: Pt[];
}

export interface Route {
  id: string;
  name: string;
  kind?: "route" | "area";
  number?: number;
  description?: string;
  encounterChance?: number;
  legs: Leg[];
}
