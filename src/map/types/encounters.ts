export type Rarity = "common" | "uncommon" | "rare";
export type Weather = "thunderstorm";

export interface Encounter {
  pokemon: string; // a species id or name; swap for your own id type later
  rarity: Rarity;
  note?: string; // "night only", "after the volcano erupts"
  weight?: number;
  condition?: "day" | "night"; // from "— At Night" / "— At Day"
  region?: "north" | "south"; // from "— Southern Only" / "— Only in North Geminos"
  requires?: string; // from "— Requires Mining kit"
  weather?: Weather;
}
