import { PAN_HEIGHT, PAN_WIDTH } from "@/map/utility/map-extent.ts";

// The pannable area, sea included, is defined as this many km².
export const VISIBLE_AREA_KM2 = 15_000_000;

export const KM_PER_MAP_UNIT = Math.sqrt(VISIBLE_AREA_KM2 / (PAN_WIDTH * PAN_HEIGHT)); // ≈ 1.1483
export const KM2_PER_MAP_UNIT2 = KM_PER_MAP_UNIT ** 2; // ≈ 1.3187

// polygonAreaKm2 and lengthKm stay as before
