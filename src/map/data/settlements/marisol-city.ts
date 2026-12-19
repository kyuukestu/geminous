import type { Settlement } from "../../types/settlement.ts";
import { ev, loc } from "../../utility/settlement-util.ts";

export const marisol: Settlement = {
  id: "marisol",
  name: "Marisol",
  type: "city",
  coordinates: [575, -200], // the central islet of Lake Cantara
  flavorText:
    "A city of stone and stained glass, Marisol sprawls across dozens of islands in Lake Dapsilis. At every level, it is a city of water. Bridges, canals, and waterways connect its disparate isles, carrying people, boats, and Pokémon between them. Many homes are built with the water in mind, their facades opening onto private docks and sheltered moorings.",
  notableLocations: [
    loc(
      "Marisol Gym",
      "The city's official Pokémon Gym, where trainers are challenged to prove their skill.",
    ),
    loc(
      "Fishing Guru",
      "A renowned angler who awards the Supreme Rod to those who overcome his fishing challenge.",
    ),
    loc(
      "Lure Master's Workshop",
      "A specialist workshop where the Lure Master crafts and distributes unique fishing lures.",
    ),
    loc(
      "Marisol Gardens",
      "An extensive network of cultivated island gardens and chinampas, supplying much of the city's produce.",
    ),
    loc(
      "Marisol Temple",
      "An ancient lakeside temple dedicated to [Legendary Pokémon].",
    ),
  ],
  notableEvents: [
    ev("Lanturn Festival", "Seasonal migration of aquatic Pokemon."),
  ],
  biomes: ["urban-city", "rivers", "lakes", "ponds"],
};
