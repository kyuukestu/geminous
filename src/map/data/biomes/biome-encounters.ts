import raw from "@map/data/legacy/habitats.txt?raw";
import type { BiomeId } from "@map/types/biomes.ts";
import type { Encounter, EncounterMethod, Rarity } from "@map/types/encounters.ts";

// Heading text, lower-cased with punctuation turned into hyphens.
const HEADINGS: Record<string, BiomeId> = {
  "forest-biomes": "forests",
  "deathly-hallows-decaying-forest": "decaying-forest",
  "jungles": "jungles",
  "sub-alpine-forest": "sub-alpine-forest",
  "grasslands": "grasslands",
  "steppes": "steppes",
  "savannas": "savannas",
  "hills": "hills",
  "thunder-lands": "thunder-lands",
  "mountains": "mountains",
  "arctic-mountains": "arctic-mountains",
  "valleys": "valleys",
  "caves": "caves",
  "ice-caves": "ice-caves",
  "heated-cave": "heated-cave",
  "magnetic-cave": "magnetic-cave",
  "volcanos": "volcanos",
  "rivers": "rivers",
  "lakes": "lakes",
  "ponds": "ponds",
  "swamps": "swamps",
  "oceans": "oceans",
  "glacial-water": "glacial-water",
  "sea-shore": "sea-shore",
  "desert": "desert",
  "ruins": "ruins",
  "tundra": "tundra",
  "urban-city": "urban-city",
  "sub-urban-town": "sub-urban-town",
  "rural-village": "rural-village",
};

// Biomes that have no list of their own borrow from others. Edit to taste.
const ALIASES: Partial<Record<BiomeId, BiomeId[]>> = {
  "rain-forests": ["jungles"],
  wetland: ["swamps", "ponds"],
};

// Typos in the old post.
const NAME_FIXES: Record<string, string> = {
  Venasaur: "Venusaur",
  Marshtop: "Marshtomp",
  Cleffable: "Clefable",
  Foretress: "Forretress",
  Duskul: "Duskull",
  Miloti: "Milotic",
  Burmey: "Burmy",
  Vuplix: "Vulpix",
  Anorinth: "Anorith",
  Pontya: "Ponyta",
  Incinroar: "Incineroar",
  Volcaron: "Volcarona",
  Aromatisee: "Aromatisse",
  Garbador: "Garbodor",
  Timbur: "Timburr",
  Kababra: "Kadabra",
  Orocorio: "Oricorio",
  Scafty: "Scrafty",
  Pinchurchin: "Pincurchin",
  Drilbu: "Drilbur",
  Glossifleur: "Gossifleur",
  Bayleaf: "Bayleef",
};

const WATER_BIOMES = new Set<BiomeId>(["rivers", "lakes", "ponds", "oceans", "glacial-water"]);
const CAVE_BIOMES = new Set<BiomeId>(["caves", "ice-caves", "heated-cave", "magnetic-cave"]);
// In a water biome these are caught by fishing instead of surfing.
const FISHING = new Set([
  "Magikarp",
  "Goldeen",
  "Feebas",
  "Dratini",
  "Barboach",
  "Remoraid",
  "Qwilfish",
]);

// The old list has no rarity, so everything starts "common". Fossils are "rare".
// Put the exceptions here, by full name.
const RARITY: Record<string, Rarity> = {
  Dratini: "uncommon",
  Larvitar: "uncommon",
  Bagon: "uncommon",
  Dreepy: "uncommon",
  Dragonair: "rare",
  Dragonite: "rare",
  Snorlax: "rare",
  Tyranitar: "rare",
  Salamence: "rare",
  Hydreigon: "rare",
  Dragapult: "rare",
  Goodra: "rare",
  "Kommo-o": "rare",
};

const HEADER = /^\s*\[header\]\s*(.+?)\s*\[\/?header\]\s*$/i;
const slug = (s: string) => s.toLowerCase().replace(/[^a-z]+/g, "-").replace(/^-|-$/g, "");

function applyNote(e: Encounter, note: string) {
  const n = note.toLowerCase();
  if (n === "at night") e.condition = "night";
  else if (n === "at day") e.condition = "day";
  else if (n === "southern only") e.region = "south";
  else if (n.startsWith("only in north")) e.region = "north";
  else if (n.startsWith("requires")) e.requires = note.replace(/^requires\s+/i, "");
  else e.note = n === "artic" ? "Arctic" : note;
}

function parse(text: string) {
  const out: Partial<Record<BiomeId, Encounter[]>> = {};
  const seen = new Set<string>();
  const unmapped = new Set<string>();
  let biome: BiomeId | null = null;
  let fossilSection = false;

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;

    const h = HEADER.exec(line);
    if (h) {
      const key = slug(h[1]);
      if (key === "fossil" || key === "fossils") {
        fossilSection = true;
        continue;
      }
      fossilSection = false;
      biome = HEADINGS[key] ?? null;
      if (!biome) unmapped.add(h[1]);
      continue;
    }
    // Skip BBCode tags and the prose sentences under some headings.
    if (!biome || line.startsWith("[") || line.length > 60) continue;

    const [nameText, ...noteParts] = line.split(/\s+[—–]\s+/);
    const m = /^(.*?)\s*(\([^)]*\))?$/.exec(nameText.replace(/\[(.*?)\]/, "($1)").trim())!;
    let base = m[1];
    let form = m[2] ?? "";
    const isFossil = fossilSection || /^\(fossil\)$/i.test(form) || /^fossilized/i.test(base);
    if (/^\(fossil\)$/i.test(form)) form = "";
    base = NAME_FIXES[base] ?? base;
    const pokemon = form ? `${base} ${form}` : base;

    const method: EncounterMethod = isFossil
      ? "fossil"
      : WATER_BIOMES.has(biome)
      ? (FISHING.has(base) ? "fishing" : "water")
      : CAVE_BIOMES.has(biome)
      ? "cave"
      : "grass";

    const key = `${biome}|${pokemon}|${method}`;
    if (seen.has(key)) continue; // the old list repeats some entries
    seen.add(key);

    const e: Encounter = {
      pokemon,
      rarity: isFossil ? "rare" : RARITY[pokemon] ?? "common",
      method,
    };
    noteParts.forEach((n) => applyNote(e, n.trim()));
    if (isFossil) e.requires ??= "Mining kit";
    (out[biome] ??= []).push(e);
  }

  for (const [id, sources] of Object.entries(ALIASES) as [BiomeId, BiomeId[]][]) {
    if (out[id]) continue;
    const merged = new Map<string, Encounter>();
    sources.flatMap((s) => out[s] ?? []).forEach((e) =>
      merged.set(`${e.pokemon}|${e.method}`, { ...e })
    );
    out[id] = [...merged.values()];
  }

  if (import.meta.env.DEV && unmapped.size) {
    console.warn("habitats.txt: headings with no biome:", [...unmapped]);
  }
  return out;
}

export const BIOME_ENCOUNTERS = parse(raw);
