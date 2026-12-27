import type { BiomeId } from "./biomes.ts";
import type { Encounter, Weather } from "@map/types/encounters.ts";

type Pt = [number, number];

export interface ZoneSpec {
  biomes: BiomeId[];
  weather?: Weather[];
  region?: "north" | "south";
  levelRange?: [number, number];
  size?: number; // target species count. Default: 75 for an area, 25 for a leg.
  pinEncounters?: string[];
  excludeEncounters?: string[];
  extraEncounters?: Encounter[];
}

export interface Zone extends ZoneSpec {
  id: string;
  name: string;
  kind: "area" | "leg";
  parent?: string; // a leg inside an area points at it
}

export interface AreaSpec extends ZoneSpec {
  id: string;
  name: string;
  terrain?: string[]; // ids of existing terrain polygons
  shapes?: Pt[][]; // your own outlines, in map [x, y]
  sea?: boolean; // open water: no landmass region, outline checked against the coasts
  description?: string;
}

export interface Area extends Zone {
  kind: "area";
  terrain: string[];
  shapes: Pt[][]; // the polygons themselves, for the map layer
  sea?: boolean;
  description?: string;
}
