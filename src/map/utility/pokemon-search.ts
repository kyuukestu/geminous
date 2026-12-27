import { areaAsRoute, areas } from "@map/data/areas.ts";
import { routes } from "@map/data/routes.ts";
import type { Leg, Route } from "@map/types/routes.ts";
import type { Rarity } from "@map/types/encounters.ts";
import { allSpecies, recordOf, speciesKey } from "@map/data/pokedex/species-traits.ts";
import { getDistribution } from "@map/utility/route-distributiuon.ts";
import { buildTable } from "@map/utility/encounter-roll.ts";
import { encounterTags } from "@map/utility/route-encounters.ts";

type Pt = [number, number];

export interface SearchEntry {
  key: string;
  name: string;
  dex: number;
  placed: boolean;
}

export interface SearchTarget {
  route: Route; // an area opens as its one-leg stand-in route
  legIndex: number;
  shapes: Pt[][]; // what to outline and fly to
}

export interface Hit {
  kind: "area" | "route";
  title: string;
  subtitle: string;
  rarity: Rarity;
  chance: number; // percent, when the conditions are met
  tags: string[];
  target: SearchTarget;
}

// ---------- Index ----------
let index: SearchEntry[] | null = null;

function buildIndex(): SearchEntry[] {
  const d = getDistribution();
  const names = new Map<string, string>();
  d.species.forEach((s) => names.set(s.key, s.name));
  d.fillOf.forEach((m) => m.forEach((e, k) => names.has(k) || names.set(k, e.pokemon)));

  const placed = new Set<string>();
  d.byZone.forEach((set) => set.forEach((k) => placed.add(k)));

  const out = new Map<string, SearchEntry>();
  for (const [key, name] of names) {
    out.set(key, { key, name, dex: recordOf(name)?.id ?? 99999, placed: placed.has(key) });
  }
  // Pokémon that exist but live nowhere yet, so a search can say so.
  for (const r of allSpecies) {
    if (!out.has(r.key)) out.set(r.key, { key: r.key, name: r.name, dex: r.id, placed: false });
  }
  return [...out.values()];
}

const getIndex = () => (index ??= buildIndex());

export function suggest(query: string, limit = 8): SearchEntry[] {
  const q = speciesKey(query);
  if (!q) return [];
  return getIndex()
    .filter((e) => e.key.includes(q))
    .sort((a, b) =>
      Number(b.key.startsWith(q)) - Number(a.key.startsWith(q)) ||
      Number(b.placed) - Number(a.placed) ||
      a.dex - b.dex
    )
    .slice(0, limit);
}

// ---------- Locating ----------
const pct = (n: number) => Math.round(n * 10) / 10;

function probe(leg: Leg, key: string) {
  // Storm species are included, and their tags say when they appear.
  const rows = buildTable(leg, { storm: true });
  const mine = rows.filter((r) => speciesKey(r.encounter.pokemon) === key);
  if (!mine.length) return null;
  const size = rows[rows.length - 1].to;
  const chance = mine.reduce((s, r) => s + (r.to - r.from + 1), 0) / size * 100;
  const best = mine[0].encounter;
  return { rarity: best.rarity, chance: pct(chance), tags: encounterTags(best) };
}

export function locate(key: string): { areas: Hit[]; routes: Hit[] } {
  const areaHits: Hit[] = [];
  for (const a of areas) {
    const route = areaAsRoute(a);
    const p = probe(route.legs[0], key);
    if (!p) continue;
    areaHits.push({
      kind: "area",
      title: a.name,
      subtitle: a.sea ? "Sea area" : "Area",
      ...p,
      target: { route, legIndex: 0, shapes: a.shapes },
    });
  }

  const routeHits: Hit[] = [];
  for (const r of routes) {
    for (const leg of r.legs) {
      const p = probe(leg, key);
      if (!p) continue;
      routeHits.push({
        kind: "route",
        title: `${r.number ? `Route ${r.number}: ` : ""}${r.name}`,
        subtitle: [r.legs.length > 1 ? leg.name : "", leg.areaId ? `in ${leg.zone.name}` : ""]
          .filter(Boolean).join(" · "),
        ...p,
        target: { route: r, legIndex: leg.index, shapes: [leg.coordinates] },
      });
    }
  }

  const byChance = (a: Hit, b: Hit) => b.chance - a.chance;
  return { areas: areaHits.sort(byChance), routes: routeHits.sort(byChance) };
}
