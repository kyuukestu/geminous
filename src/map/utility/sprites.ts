import manifest from "@map/data/pokedex/sprites.json" with { type: "json" };
import { baseKey, formOf } from "@map/data/pokedex/species-traits.ts";

const IDS = manifest as Record<string, number>;

// "Vulpix (Alolan)" -> the Alolan sprite, falling back to the base form. null = no sprite (fossil items, typos).
export function spriteUrl(name: string): string | null {
  const base = baseKey(name);
  const form = formOf(name);
  const id = (form && IDS[`${base}:${form}`]) || IDS[base];
  return id ? `${import.meta.env.BASE_URL}sprites/pokemon/${id}.png` : null;
}
