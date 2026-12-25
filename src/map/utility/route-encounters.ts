import type { Route } from "@map/types/routes.ts";
import type { BiomeId } from "@map/types/biomes.ts";
import type { Encounter, Rarity } from "@map/types/encounters.ts";
import { BIOME_ENCOUNTERS } from "@map/data/biomes/biome-encounters.ts";

const ORDER: Rarity[] = ["common", "uncommon", "rare"];

const REGION = { north: "northern", south: "southern" } as const;
export const encounterTags = (e: Encounter): string[] =>
  [
    e.condition && `${e.condition} only`,
    e.region && `${REGION[e.region]} only`,
    e.requires && `needs ${e.requires}`,
    e.note,
  ].filter(Boolean) as string[];

export interface ResolvedEncounter extends Encounter {
  fromBiomes: (BiomeId | "route")[];
}

export function routeEncounters(route: Route): ResolvedEncounter[] {
  const merged = new Map<string, ResolvedEncounter>();
  const excluded = new Set(route.excludeEncounters ?? []);

  const add = (e: Encounter, source: BiomeId | "route") => {
    if (excluded.has(e.pokemon)) return;
    if (e.region && route.region && e.region !== route.region) return;
    const key = `${e.pokemon}|${e.method ?? "grass"}`;
    const have = merged.get(key);
    if (!have) {
      merged.set(key, { ...e, fromBiomes: [source] });
      return;
    }
    have.fromBiomes.push(source);
    // The same Pokémon in two biomes keeps the more common listing.
    if (ORDER.indexOf(e.rarity) < ORDER.indexOf(have.rarity)) have.rarity = e.rarity;
  };

  route.biomes.forEach((b) => (BIOME_ENCOUNTERS[b] ?? []).forEach((e) => add(e, b)));
  (route.extraEncounters ?? []).forEach((e) => add(e, "route"));

  return [...merged.values()].sort(
    (a, b) =>
      ORDER.indexOf(a.rarity) - ORDER.indexOf(b.rarity) || a.pokemon.localeCompare(b.pokemon),
  );
}
