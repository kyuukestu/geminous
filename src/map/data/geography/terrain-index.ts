import type { GeographicArea } from "@map/types/geographic-feature.ts";
import { mountainRanges } from "./mountains.ts";
import { rainforests } from "./rain-forests.ts";
import { drylands } from "./drylands.ts";
import { deserts } from "./deserts.ts";
import { plains } from "./plains.ts";
import { islandArctic, islandForests, islandMountains } from "./island-terrain.ts";
import { marshAreas } from "./marsh.ts";
import { volcanoAreas } from "./volcano.ts";
import { polarIslands, polarRocks } from "@map/data/geography/polar-islands.ts";

export const TERRAIN = new Map<string, GeographicArea>(
  [
    ...mountainRanges,
    ...rainforests,
    ...drylands,
    ...deserts,
    ...plains,
    ...islandForests,
    ...islandArctic,
    ...islandMountains,
    ...marshAreas,
    ...volcanoAreas,
    ...polarIslands,
    ...polarRocks,
  ].map((a) => [a.id, a]),
);
