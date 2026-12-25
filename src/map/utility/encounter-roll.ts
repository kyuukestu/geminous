import type { Route } from "@map/types/routes.ts";
import type { EncounterMethod, Rarity } from "@map/types/encounters.ts";
import {
  encounterTags,
  type ResolvedEncounter,
  routeEncounters,
} from "@map/utility/route-encounters.ts";

// Share of the d100 table each rarity tier gets. Empty tiers are skipped and the rest are rescaled.
export const TIER_SHARE: Record<Rarity, number> = { common: 60, uncommon: 30, rare: 10 };

export interface TableRow {
  encounter: ResolvedEncounter;
  from: number; // inclusive, 1-100
  to: number;
}

export function availableMethods(route: Route): EncounterMethod[] {
  return [...new Set(routeEncounters(route).map((e) => e.method ?? "grass"))];
}

export function buildTable(route: Route, method: EncounterMethod): TableRow[] {
  const pool = routeEncounters(route).filter((e) => (e.method ?? "grass") === method);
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
  trigger: number | null; // d100 for the encounter check, null if the route always triggers
  triggered: boolean;
  roll?: number; // d100 on the table
  row?: TableRow;
  level?: number;
  text: string; // ready to paste into the chat
}

const d = (n: number) => Math.floor(Math.random() * n) + 1;

export function rollEncounter(route: Route, method: EncounterMethod): RollResult {
  const where = `${route.number ? `Route ${route.number}: ` : ""}${route.name}`;
  const chance = route.encounterChance ?? 100;

  const table = buildTable(route, method);

  const [lo, hi] = route.levelRange ?? [0, 0];
  const size = table[table.length - 1].to;
  const roll = d(size);
  const level = route.levelRange ? lo + d(hi - lo + 1) - 1 : undefined;

  const row = table.find((r) => roll >= r.from && roll <= r.to) ?? table[table.length - 1];

  const e = row.encounter;
  const tags = encounterTags(e);

  let trigger: number | null = null;
  if (chance < 100) {
    trigger = d(100);
    if (trigger > chance) {
      return {
        trigger,
        triggered: false,
        text:
          `${where} — d${size}: ${roll} → a wild ${e.pokemon}${
            level ? ` (Lv ${level})` : ""
          } appears! ` +
          `[${e.rarity}, ${method}${tags.length ? ", " + tags.join(", ") : ""}]`,
      };
    }
  }

  if (!table.length) {
    return { trigger, triggered: false, text: `${where} — nothing to find by ${method} here.` };
  }

  return {
    trigger,
    triggered: true,
    roll,
    row,
    level,
    text:
      `${where} — d100: ${roll} → a wild ${e.pokemon}${level ? ` (Lv ${level})` : ""} appears! ` +
      `[${e.rarity}, ${method}${e.note ? `, ${e.note}` : ""}]`,
  };
}
