import type { BiomeId } from "@/map/types/biomes.ts";

export type SettlementType = "city" | "town" | "village";

export interface Settlement {
  id: string;
  name: string;
  type: SettlementType;
  coordinates: [x: number, y: number];

  flavorText: string;

  notableLocations: SettlementLocation[];
  notableEvents: SettlementEvent[];

  biomes: BiomeId[];

  // Later: pages with more detail. The dialog shows these when present.
  links?: SettlementLink[];
}

export interface SettlementLocation {
  id: string;
  name: string;
  description?: string;
}

export interface SettlementEvent {
  id: string;
  name: string;
  description?: string;
}

export interface SettlementLink {
  label: string;
  href: string;
}
