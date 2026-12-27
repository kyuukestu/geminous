import type { Zone } from "@map/types/zones.ts";
import type { BiomeId } from "@map/types/biomes.ts";
import type { Encounter, Weather } from "@map/types/encounters.ts";
import { BIOME_ENCOUNTERS, WEATHER_ENCOUNTERS } from "@map/data/biomes/biome-encounters.ts";
import { zones } from "../data/zones.ts";
import {
  allSpecies,
  baseKey,
  lineOf,
  lineRecords,
  type RangeClass,
  recordOf,
  speciesKey,
  traitsOf,
} from "@map/data/pokedex/species-traits.ts";

export const DISTRIBUTION = {
  seed: "geminos-1",
  share: { widespread: 0.8, regional: 0.4, local: 0.15 } as Record<
    Exclude<RangeClass, "unique">,
    number
  >,
  capacity: { area: 75, leg: 25 }, // default Pokémon per zone, overridden by `size`
  speciesPerLine: 2, // converts that Pokémon target into line slots
  fillEvolutions: true, // bring the rest of a line along
  maxBranches: 2, // lines that branch more than this aren't filled
  fitToCapacity: true,
  jitter: 1.5,
  loadWeight: 12,
};

// Slots, counted in evolution lines.
export const capacityOf = (z: Zone) =>
  Math.max(1, Math.round((z.size ?? DISTRIBUTION.capacity[z.kind]) / DISTRIBUTION.speciesPerLine));

type Source = { biome: BiomeId } | { weather: Weather };
interface Species {
  key: string;
  name: string;
  entries: { src: Source; e: Encounter }[];
}

interface Line {
  key: string;
  members: Species[];
  rep: Species;
}

export interface Distribution {
  species: Map<string, Species>;
  lines: Map<string, Line>;
  lineMembers: Map<string, Map<string, Set<string>>>; // zone -> line -> species keys
  byZone: Map<string, Set<string>>; // zone -> species keys
  fillOf: Map<string, Map<string, Encounter>>; // zone -> evolution fill-ins
  zonesOf: Map<string, string[]>; // line -> zone ids
  candidates: Map<string, number>; // line -> zones it could live in
  unreachable: string[];
}

const inZone = (
  z: Zone,
  s: Source,
) => ("biome" in s ? z.biomes.includes(s.biome) : !!z.weather?.includes(s.weather));
const regionOk = (e: Encounter, z: Zone) => !e.region || !z.region || e.region === z.region;

// Odds for a leg picking from its area's pool. Common, widespread species are favoured.
const RARITY_W = { common: 4, uncommon: 2, rare: 1 } as const;
const RANGE_W: Record<RangeClass, number> = { widespread: 2, regional: 1.5, local: 1, unique: 0.5 };

function hash01(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 15;
  h = Math.imul(h, 2246822507);
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

let cache: Distribution | null = null;
export const getDistribution = () => (cache ??= build());
export const isAssigned = (zoneId: string, pokemon: string) =>
  getDistribution().byZone.get(zoneId)?.has(speciesKey(pokemon)) ?? false;

function build(): Distribution {
  const species = new Map<string, Species>();
  const collect = (src: Source, list: Encounter[]) => {
    for (const e of list) {
      const key = speciesKey(e.pokemon);
      const s = species.get(key) ?? { key, name: e.pokemon, entries: [] };
      s.entries.push({ src, e });
      species.set(key, s);
    }
  };
  for (const [biome, list] of Object.entries(BIOME_ENCOUNTERS) as [BiomeId, Encounter[]][]) {
    collect({ biome }, list);
  }
  for (const [weather, list] of Object.entries(WEATHER_ENCOUNTERS) as [Weather, Encounter[]][]) {
    collect({ weather }, list);
  }

  // ----- Evolution lines: the unit that takes a slot -----
  const stageOf = (s: Species) => recordOf(s.name)?.stage ?? 1;
  const lines = new Map<string, Line>();
  const lineOfKey = new Map<string, string>();
  for (const s of species.values()) {
    const key = lineOf(s.name);
    const l = lines.get(key) ?? { key, members: [], rep: s };
    l.members.push(s);
    lines.set(key, l);
    lineOfKey.set(s.key, key);
  }
  // The lowest stage represents the line, so Charmander decides how widespread Charizard is.
  for (const l of lines.values()) {
    l.rep = [...l.members].sort((a, b) =>
      stageOf(a) - stageOf(b) || traitsOf(a.name).order - traitsOf(b.name).order
    )[0];
  }

  const top = zones.filter((z) => !z.parent);
  const kids = zones.filter((z) => z.parent);

  const blocked = (z: Zone, key: string) =>
    z.excludeEncounters?.some((x) => speciesKey(x) === key) ?? false;
  const matches = (z: Zone, s: Species) =>
    !blocked(z, s.key) && s.entries.some(({ src, e }) => inZone(z, src) && regionOk(e, z));

  const lineMembers = new Map(zones.map((z) => [z.id, new Map<string, Set<string>>()]));
  const fillOf = new Map(zones.map((z) => [z.id, new Map<string, Encounter>()]));

  // Puts one line into a zone: members that live there, plus the rest of the line.
  const place = (l: Line, z: Zone) => {
    const set = new Set<string>();
    l.members.forEach((m) => matches(z, m) && set.add(m.key));
    if (DISTRIBUTION.fillEvolutions) {
      for (const r of lineRecords(l.key, DISTRIBUTION.maxBranches)) {
        if (set.has(r.key) || blocked(z, r.key)) continue;
        set.add(r.key);
        fillOf.get(z.id)!.set(r.key, { pokemon: r.name, rarity: "common" });
      }
    }
    if (set.size) lineMembers.get(z.id)!.set(l.key, set);
  };

  // ----- Plan: which zones could host each line, and how many it should get -----
  const lineList = [...lines.values()].sort(
    (a, b) => traitsOf(a.rep.name).order - traitsOf(b.rep.name).order || a.key.localeCompare(b.key),
  );
  const candidates = new Map<string, number>();
  const unreachable: string[] = [];
  const plans = [];

  for (const l of lineList) {
    const t = traitsOf(l.rep.name);
    const cands = top.filter((z) => l.members.some((m) => matches(z, m)));
    if (!cands.length) {
      unreachable.push(...l.members.map((m) => m.name));
      continue;
    }
    candidates.set(l.key, cands.length);
    const pinned = cands.filter((z) =>
      z.pinEncounters?.some((x) => lineOfKey.get(speciesKey(x)) === l.key)
    );
    const want = t.range === "unique" ? 1 : DISTRIBUTION.share[t.range] * cands.length;
    plans.push({ l, cands, pinned, want });
  }

  // ----- Pass A: lines -> areas and standalone legs, each filled to its own slot count -----
  const demand = plans.reduce((n, p) => n + Math.max(1, p.want), 0);
  const supply = top.reduce((n, z) => n + capacityOf(z), 0);
  const scale = DISTRIBUTION.fitToCapacity ? Math.min(1, supply / demand) : 1;

  const load = new Map(zones.map((z) => [z.id, 0]));
  const zonesOf = new Map<string, string[]>();

  for (const { l, cands, pinned, want } of plans) {
    const k = Math.min(cands.length, Math.max(1, Math.round(want * scale), pinned.length));
    const score = (z: Zone) => {
      const fill = load.get(z.id)! / capacityOf(z);
      return fill * DISTRIBUTION.loadWeight + (fill >= 1 ? 100 : 0) +
        DISTRIBUTION.jitter * hash01(`${DISTRIBUTION.seed}|${l.key}|${z.id}`);
    };
    const rest = cands.filter((z) => !pinned.includes(z)).sort((a, b) => score(a) - score(b));
    const chosen = [...pinned, ...rest.slice(0, k - pinned.length)];
    for (const z of chosen) {
      place(l, z);
      load.set(z.id, load.get(z.id)! + 1);
    }
    zonesOf.set(l.key, chosen.map((z) => z.id));
  }

  // ----- Pass B: each leg inside an area draws its own lines from the area's pool -----
  for (const z of kids) {
    const pool = lineMembers.get(z.parent!)!;
    const mine = lineMembers.get(z.id)!;
    const pinLines = [
      ...new Set(
        (z.pinEncounters ?? []).map((x) => lineOfKey.get(speciesKey(x))).filter((k): k is string =>
          !!k
        ),
      ),
    ];

    // Weighted sampling without replacement: a larger weight gives a smaller rank, so an earlier pick.
    const ranked = [...pool.keys()]
      .filter((lk) => !pinLines.includes(lk))
      .map((lk) => {
        const t = traitsOf(lines.get(lk)!.rep.name);
        const u = Math.max(1e-9, hash01(`${DISTRIBUTION.seed}|${z.id}|${lk}`));
        return { lk, rank: -Math.log(u) / (RARITY_W[t.rarity] * RANGE_W[t.range]) };
      })
      .sort((a, b) => a.rank - b.rank);

    const take = Math.max(0, capacityOf(z) - pinLines.length);
    const chosen = [...pinLines, ...ranked.slice(0, take).map((r) => r.lk)];
    const areaFill = fillOf.get(z.parent!)!;

    for (const lk of chosen) {
      const fromArea = pool.get(lk);
      if (!fromArea) {
        place(lines.get(lk)!, z);
        continue;
      } // pinned, but not in the area's pool
      const keep = new Set([...fromArea].filter((k) => !blocked(z, k)));
      if (!keep.size) continue;
      mine.set(lk, keep);
      keep.forEach((k) => areaFill.has(k) && fillOf.get(z.id)!.set(k, areaFill.get(k)!));
    }
  }

  const byZone = new Map(
    zones.map((z) => [z.id, new Set([...lineMembers.get(z.id)!.values()].flatMap((s) => [...s]))]),
  );
  return { species, lines, lineMembers, byZone, fillOf, zonesOf, candidates, unreachable };
}

// ---------- Diagnostics (dev only) ----------
export function distributionReport() {
  const d = getDistribution();
  const homed = new Set([...d.species.values()].map((s) => baseKey(s.name)));
  const unhomed = allSpecies.filter((s) => !s.legendary && !s.mythical && !homed.has(s.key));
  const unknown = [...d.species.values()].filter((s) => !traitsOf(s.name).known).map((s) => s.name);

  console.groupCollapsed("Encounter distribution");
  console.table(zones.map((z) => ({
    zone: z.name,
    kind: z.parent ? `leg in ${z.parent}` : z.kind,
    targetLines: capacityOf(z),
    lines: d.lineMembers.get(z.id)?.size ?? 0,
    species: d.byZone.get(z.id)?.size ?? 0,
    biomes: z.biomes.join(", "),
    weather: z.weather?.join(", ") ?? "",
  })));
  const short = zones.filter((z) => (d.lineMembers.get(z.id)?.size ?? 0) < capacityOf(z) * 0.8);
  if (short.length) {
    console.warn(
      "Zones well under their slot target (add biomes or lower `size`):",
      short.map((z) => z.name),
    );
  }

  console.table((["widespread", "regional", "local", "unique"] as const).map((range) => {
    const list = [...d.lines.values()].filter((l) =>
      d.zonesOf.has(l.key) && traitsOf(l.rep.name).range === range
    );
    const n = list.length || 1;
    const avg = list.reduce((a, l) => a + d.zonesOf.get(l.key)!.length, 0) / n;
    const share = list.reduce((a, l) =>
      a + d.zonesOf.get(l.key)!.length / d.candidates.get(l.key)!, 0) / n;
    return {
      range,
      lines: list.length,
      avgZones: +avg.toFixed(1),
      avgShareOfCandidates: `${Math.round(share * 100)}%`,
    };
  }));

  const pools: [string, Encounter[], number][] = [
    ...(Object.entries(BIOME_ENCOUNTERS) as [BiomeId, Encounter[]][]).map(
      ([b, l]) =>
        [b, l, zones.filter((z) => z.biomes.includes(b)).length] as [string, Encounter[], number],
    ),
    ...(Object.entries(WEATHER_ENCOUNTERS) as [Weather, Encounter[]][]).map(
      ([w, l]) =>
        [`weather: ${w}`, l, zones.filter((z) => z.weather?.includes(w)).length] as [
          string,
          Encounter[],
          number,
        ],
    ),
  ];
  console.table(pools.map(([name, list, n]) => ({
    pool: name,
    species: list.length,
    zones: n,
    speciesPerZone: n ? +(list.length / n).toFixed(1) : "no zones",
  })));

  if (d.unreachable.length) {
    console.warn(`${d.unreachable.length} species live only where no zone goes:`, d.unreachable);
  }
  if (unknown.length) {
    console.warn("Not in pokedex.json (typo, or a non-species like a fossil item):", unknown);
  }
  if (unhomed.length) {
    const byGen: Record<string, string[]> = {};
    unhomed.forEach((s) => (byGen[`Gen ${s.gen}`] ??= []).push(s.name));
    console.warn(`${unhomed.length} Pokémon have no habitat yet:`, byGen);
  }
  console.groupEnd();
}

export function speciesAtlas() {
  const d = getDistribution();
  return [...d.species.values()]
    .map((s) => {
      const t = traitsOf(s.name);
      const rec = recordOf(s.name);
      return {
        dex: rec?.id ?? "?",
        name: s.name,
        gen: rec?.gen ?? "?",
        rarity: t.rarity,
        range: t.range,
        habitats: [
          ...new Set(s.entries.map((x) => ("biome" in x.src ? x.src.biome : `⚡${x.src.weather}`))),
        ].join(", "),
        zones: d.zonesOf.get(s.key)?.length ?? 0,
      };
    })
    .sort((a, b) => Number(a.dex) - Number(b.dex));
}
