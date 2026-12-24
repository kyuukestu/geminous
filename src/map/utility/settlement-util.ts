import type { SettlementEvent, SettlementLocation } from "@/map/types/settlement.ts";

export const loc = (name: string, description?: string): SettlementLocation => ({
  id: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
  name,
  description,
});

export const ev = (name: string, description?: string): SettlementEvent => ({
  id: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
  name,
  description,
});
