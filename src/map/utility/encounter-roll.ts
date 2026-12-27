import type { Leg, Route } from "@map/types/routes.ts";
import type { Rarity } from "@map/types/encounters.ts";
import {
  type EncounterContext,
  encounterTags,
  legEncounters,
  type ResolvedEncounter,
} from "@map/utility/route-encounters.ts";

export const TIER_SHARE: Record<Rarity, number> = { common: 60, uncommon: 30, rare: 10 };

export interface TableRow {
  encounter: ResolvedEncounter;
  from: number;
  to: number;
}

export function buildTable(leg: Leg, ctx: EncounterContext = {}): TableRow[] {
  const pool = legEncounters(leg, ctx);
  const size = pool.length > 50 ? 1000 : 100;
  const tiers = (Object.keys(TIER_SHARE) as Rarity[])
    .map((r) => ({ r, items: pool.filter((e) => e.rarity === r) }))
    .filter((t) => t.items.length);
  const shareTotal = tiers.reduce((s, t) => s + TIER_SHARE[t.r], 0);

  const weights: { e: ResolvedEncounter; w: number }[] = [];
  for (const t of tiers) {
    const tierSize = (TIER_SHARE[t.r] / shareTotal) * size;
    const sum = t.items.reduce((s, e) => s + (e.weight ?? 1), 0);
    t.items.forEach((e) => weights.push({ e, w: (tierSize * (e.weight ?? 1)) / sum }));
  }

  const rows: TableRow[] = [];
  let cum = 0;
  let prev = 0;
  for (const { e, w } of weights) {
    cum += w;
    const end = Math.round(cum);
    if (end > prev) rows.push({ encounter: e, from: prev + 1, to: end });
    prev = end;
  }
  if (rows.length) rows[rows.length - 1].to = size;
  return rows;
}

export interface RollResult {
  triggered: boolean;
  roll?: number;
  row?: TableRow;
  level?: number;
  text: string;
}

const d = (n: number) => Math.floor(Math.random() * n) + 1;

export function rollEncounter(route: Route, leg: Leg, ctx: EncounterContext = {}): RollResult {
  const where = `${route.number ? `Route ${route.number}: ` : ""}${route.name}` +
    (route.legs.length > 1 ? ` (${leg.name})` : "");

  const chance = route.encounterChance ?? 100;
  if (chance < 100) {
    const t = d(100);
    if (t > chance) {
      return {
        triggered: false,
        text: `${where} — d100: ${t} (needs ${chance} or less). No encounter.`,
      };
    }
  }

  const table = buildTable(leg, ctx);
  if (!table.length) {
    return { triggered: false, text: `${where} — nothing to find here right now.` };
  }

  const size = table[table.length - 1].to;
  const roll = d(size);
  const row = table.find((r) => roll >= r.from && roll <= r.to) ?? table[table.length - 1];
  const [lo, hi] = leg.levelRange ?? [0, 0];
  const level = leg.levelRange ? lo + d(hi - lo + 1) - 1 : undefined;

  const e = row.encounter;
  const tags = encounterTags(e);
  return {
    triggered: true,
    roll,
    row,
    level,
    text:
      `${where} — d${size}: ${roll} → a wild ${e.pokemon}${
        level ? ` (Lv ${level})` : ""
      } appears! ` +
      `[${e.rarity}${tags.length ? ", " + tags.join(", ") : ""}]`,
  };
}
