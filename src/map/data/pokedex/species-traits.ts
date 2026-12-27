import dex from "./pokedex.json" with { type: "json" };
import type { Rarity } from "@map/types/encounters.ts";
import type { RangeClass, SpeciesRecord } from "@map/types/pokedex.ts";

export type { RangeClass };
export const allSpecies = dex as SpeciesRecord[];

// "Vulpix (Alolan)" -> "vulpixalolan"; baseKey drops the form: "vulpix".
export const speciesKey = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, "");
export const baseKey = (name: string) => speciesKey(name.replace(/\s*[([].*$/, ""));

const BY_KEY = new Map(allSpecies.map((s) => [s.key, s]));
export const recordOf = (name: string) => BY_KEY.get(baseKey(name));

const REGIONAL = /\((Alolan|Galarian|Hisuian|Paldean)\)/i;

// Evolutions that exist only for a regional form but have no form tag of their own.
const FORM_ONLY: Record<string, string> = {
  perrserker: "galarian",
  obstagoon: "galarian",
  sirfetchd: "galarian",
  mrrime: "galarian",
  runerigus: "galarian",
  cursola: "galarian",
};

export const formOf = (name: string) => REGIONAL.exec(name)?.[1].toLowerCase() ?? "";

// The evolution line a species belongs to: "4" (Charmander's family), "37:alolan", "52:galarian".
export function lineOf(name: string): string {
  const rec = recordOf(name);
  const form = formOf(name) || (rec ? FORM_ONLY[rec.key] ?? "" : "");
  return `${rec ? rec.family : speciesKey(name)}${form ? ":" + form : ""}`;
}

const FAMILY = new Map<number, SpeciesRecord[]>();
for (const r of allSpecies) FAMILY.set(r.family, [...(FAMILY.get(r.family) ?? []), r]);

const recordLine = (r: SpeciesRecord) =>
  `${r.family}${FORM_ONLY[r.key] ? ":" + FORM_ONLY[r.key] : ""}`;

// Every stage of a plain line, for filling in evolutions. Regional lines and heavily
// branching lines return nothing, so only their listed habitats count.
export function lineRecords(line: string, maxBranches: number): SpeciesRecord[] {
  if (line.includes(":")) return [];
  const recs = (FAMILY.get(Number(line)) ?? []).filter((r) => recordLine(r) === line);
  const kids = new Map<string, number>();
  recs.forEach((r) => r.evolvesFrom && kids.set(r.evolvesFrom, (kids.get(r.evolvesFrom) ?? 0) + 1));
  if (Math.max(0, ...kids.values()) > maxBranches) return [];
  return recs.filter((r) => !r.legendary && !r.mythical);
}

export interface Traits {
  rarity: Rarity;
  range: RangeClass;
  family: string; // species in a family prefer the same routes
  order: number; // processing order: national dex number
  known: boolean; // false = not in pokedex.json (typo, fossil item, ...)
}

// The exceptions. Keyed by speciesKey (a form key like "vulpixalolan" wins over "vulpix").
const OVERRIDES: Record<string, Partial<Pick<Traits, "rarity" | "range">>> = {
  eevee: { rarity: "uncommon", range: "regional" },
  dratini: { rarity: "rare", range: "local" },
  ditto: { rarity: "rare", range: "unique" },
};

export function traitsOf(name: string): Traits {
  const o = OVERRIDES[speciesKey(name)] ?? OVERRIDES[baseKey(name)] ?? {};
  const rec = recordOf(name);

  if (!rec) {
    return {
      rarity: o.rarity ?? "rare",
      range: o.range ?? "local",
      family: speciesKey(name),
      order: 99999,
      known: false,
    };
  }

  const special = rec.legendary || rec.mythical;
  const tier: Rarity = special
    ? "rare"
    : rec.captureRate >= 150
    ? "common"
    : rec.captureRate >= 60
    ? "uncommon"
    : "rare";
  const rarity = o.rarity ?? tier;
  const range: RangeClass = o.range ??
    (special
      ? "unique"
      : rarity === "common" && rec.stage === 1
      ? "widespread"
      : rarity === "rare"
      ? "local"
      : "regional");

  const isForm = /[([]/.test(name);
  return {
    rarity,
    range,
    family: String(rec.family),
    order: rec.id + (isForm ? 0.5 : 0),
    known: true,
  };
}
