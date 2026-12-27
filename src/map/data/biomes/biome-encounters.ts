import type { BiomeId } from "@map/types/biomes.ts";
import type { Encounter, Weather } from "@map/types/encounters.ts";
import { SPECIES_HABITATS } from "@map/data/pokedex/species-habitats.ts";

export const BIOME_ENCOUNTERS: Partial<Record<BiomeId, Encounter[]>> = {};
export const WEATHER_ENCOUNTERS: Partial<Record<Weather, Encounter[]>> = {};

for (const [pokemon, habitats] of Object.entries(SPECIES_HABITATS)) {
  for (const h of habitats) {
    const o = typeof h === "string" ? { biome: h } : h;

    // Pull the source out, so only the encounter fields are left in `extra`.
    let pool: Encounter[];
    let extra: Omit<Encounter, "pokemon" | "rarity">;
    if ("biome" in o) {
      const { biome, ...rest } = o;
      pool = BIOME_ENCOUNTERS[biome] ??= [];
      extra = rest;
    } else {
      const { weather, ...rest } = o;
      pool = WEATHER_ENCOUNTERS[weather] ??= [];
      extra = rest;
    }

    // Rarity comes from the species traits. Entries with a requirement (fossils) keep "rare".
    const e: Encounter = { pokemon, rarity: extra.requires ? "rare" : "common", ...extra };

    const same = (x: Encounter) =>
      x.pokemon === pokemon &&
      x.requires === e.requires &&
      x.condition === e.condition &&
      x.region === e.region;
    if (!pool.some(same)) pool.push(e);
  }
}
