import type { SettlementType } from "@/map/types/settlement.ts";

const SHAPES: Record<SettlementType, string> = {
  // Walled city with a central keep and a gate.
  city: `
    <path class="s-body" d="M2 21V11h3V8h2v3h2V5l3-2 3 2v6h2V8h2v3h3v10H2Z"/>
    <path class="s-detail" d="M10.5 21v-4a1.5 1.5 0 0 1 3 0v4Z"/>`,
  // Two houses.
  town: `
    <path class="s-body" d="M2 21v-8l4.5-4.5L11 13v8Z"/>
    <path class="s-body" d="M11 21V11l5.5-5.5L22 11v10Z"/>
    <path class="s-detail" d="M15 21v-4h3v4Z"/>`,
  // A single hut.
  village: `
    <path class="s-body" d="M5 21v-8l7-6.5 7 6.5v8Z"/>
    <path class="s-detail" d="M10.5 21v-4.5h3V21Z"/>`,
};

export function settlementIconSvg(type: SettlementType): string {
  return `<svg class="settlement-icon" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">${
    SHAPES[type]
  }<path class="s-ground" d="M1 21.5h22"/></svg>`;
}
