import type { Leg } from "@map/types/routes.ts";
import type { Encounter, Rarity } from "@map/types/encounters.ts";
import { BIOME_ENCOUNTERS, WEATHER_ENCOUNTERS } from "@map/data/biomes/biome-encounters.ts";
import { speciesKey, traitsOf } from "@map/data/pokedex/species-traits.ts";
import { getDistribution, isAssigned } from "@map/utility/route-distributiuon.ts";

const ORDER: Rarity[] = ["common", "uncommon", "rare"];

export interface EncounterContext {
  time?: "day" | "night"; // none = both
  storm?: boolean; // true = thunderstorm species are available
}

export interface ResolvedEncounter extends Encounter {
  fromBiomes: string[];
}

const REGION = { north: "northern", south: "southern" } as const;
export const encounterTags = (e: Encounter): string[] =>
  [
    e.condition && `${e.condition} only`,
    e.weather && `during ${e.weather}s`,
    e.region && `${REGION[e.region]} only`,
    e.requires && `needs ${e.requires}`,
    e.note,
  ].filter(Boolean) as string[];

export function legEncounters(leg: Leg, ctx: EncounterContext = {}): ResolvedEncounter[] {
  const z = leg.zone;
  const excluded = new Set(
    [...(z.excludeEncounters ?? []), ...(leg.excludeEncounters ?? [])].map(speciesKey),
  );
  const merged = new Map<string, ResolvedEncounter>();

  const add = (raw: Encounter, source: string, own = false) => {
    if (excluded.has(speciesKey(raw.pokemon))) return;
    if (raw.region && z.region && raw.region !== z.region) return;
    if (raw.condition && ctx.time && raw.condition !== ctx.time) return;
    if (raw.weather && !ctx.storm) return;

    // One-offs and requirement entries keep their written rarity; the rest come from the traits.
    const rarity: Rarity = own || raw.requires ? raw.rarity : traitsOf(raw.pokemon).rarity;
    const key = `${speciesKey(raw.pokemon)}|${raw.requires ?? ""}|${raw.condition ?? ""}`;
    const have = merged.get(key);
    if (!have) {
      merged.set(key, { ...raw, rarity, fromBiomes: [source] });
      return;
    }
    have.fromBiomes.push(source);
    if (!raw.weather) delete have.weather; // also found in ordinary weather
    if (ORDER.indexOf(rarity) < ORDER.indexOf(have.rarity)) have.rarity = rarity;
  };

  z.biomes.forEach((b) =>
    (BIOME_ENCOUNTERS[b] ?? []).forEach((e) => {
      if (isAssigned(z.id, e.pokemon)) add(e, b);
    })
  );
  z.weather?.forEach((w) =>
    (WEATHER_ENCOUNTERS[w] ?? []).forEach((e) => {
      if (isAssigned(z.id, e.pokemon)) add({ ...e, weather: w }, w);
    })
  );
  // Evolutions that came along with a line placed in this zone
  getDistribution().fillOf.get(z.id)?.forEach((e) => add(e, "evolution line"));

  (z.extraEncounters ?? []).forEach((e) => add(e, "area", true));
  (leg.extraEncounters ?? []).forEach((e) => add(e, "route", true));

  return [...merged.values()].sort(
    (a, b) =>
      ORDER.indexOf(a.rarity) - ORDER.indexOf(b.rarity) || a.pokemon.localeCompare(b.pokemon),
  );
}
