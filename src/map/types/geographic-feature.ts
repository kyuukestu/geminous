export type GeographicAreaType =
  | "mountains"
  | "rainforest"
  | "forests"
  | "plains"
  | "drylands"
  | "desert"
  | "swamp"
  | "lake"
  | "meadow"
  | "savanna"
  | "steppe"
  | "wetland"
  | "snow"
  | "ice"
  | "arctic"
  | "valley"
  | "ash"
  | "volcano"
  | "lava"
  | "crater"
  | "city"
  | "causeway"
  | "polar"
  | "rock"
  | "floe"
  | "marsh"
  | "channel"
  | "hummock"
  | "ruins"
  | "labyrinth";

export type Point = [number, number];

export interface GeographicArea {
  id: string;
  name: string;
  type: GeographicAreaType;
  coordinates: Point[];
}

export interface GeographicLine {
  id: string;
  name: string;
  type: "river";
  coordinates: [number, number][];
  weight?: number;
}
