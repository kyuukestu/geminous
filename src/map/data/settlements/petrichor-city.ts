import { HOLLOWMERE } from "../geography/marsh.ts";
import type { Settlement } from "../../types/settlement.ts";
import { ev, loc } from "../../utility/settlement-util.ts";

export const petrichor: Settlement = {
  id: "petrichor",
  name: "Petrichor",
  type: "city",
  coordinates: HOLLOWMERE,
  flavorText:
    "A city built on the one firm island in a vast marsh, around the broken walls of a labyrinth older than any record. Its people live by guiding delvers into the maze and selling what comes out of it.",
  notableLocations: [
    loc("The Labyrinth Gate", "The only maintained entrance to the maze, watched day and night."),
    loc("The Delvers' Exchange", "Maps, rope and salvage are bought and sold here."),
    loc("The Drowned Quarter", "Streets that sank into the marsh. The lowest floors are flooded."),
  ],
  notableEvents: [
    ev(
      "The Opening of the Third Ring",
      "A collapse exposed a deeper level, and the city has since divided over whether to seal it.",
    ),
    ev(
      "The Reed-Fire Festival",
      "Each autumn the marsh is lit with lanterns, to guide back the lost.",
    ),
  ],
  biomes: ["wetland", "lakes", "forests"],
};
