import type { Zone } from "@map/types/zones.ts";
import { areas } from "@map/data/areas.ts";
import { routes } from "@map/data/routes.ts";

// Every area, plus every leg that defines its own biomes.
export const zones: Zone[] = [...areas, ...routes.flatMap((r) => r.legs.map((l) => l.zone))];
