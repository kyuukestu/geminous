import type { Settlement } from "../../types/settlement.ts";
import { ev, loc } from "../../utility/settlement-util.ts";

export const seafare: Settlement = {
  id: "seafare",
  name: "Seafare",
  type: "city",
  coordinates: [-200, -280],
  flavorText:
    "A bustling port city where commerce and culture meet. Seafare's harbour is its beating heart, welcoming ships and visitors from across the world. Its waterfront is lined with grand civic buildings, theatres, markets, and bustling promenades, while the city's maritime heritage remains deeply woven into everyday life.",
  notableLocations: [
    loc(
      "Seafare Opera House",
      "An architectural landmark overlooking the harbour, hosting operas, orchestral performances, and other grand productions.",
    ),
    loc(
      "Seafare Theatre",
      "A historic performing arts venue showcasing local productions, touring performers, and theatrical traditions from across the region.",
    ),
    loc(
      "Sapphira Grand Port",
      "The city's principal harbour, accommodating international trade vessels, passenger ships, and maritime traffic from across Geminos.",
    ),
    loc(
      "Seafare Casino",
      "A prominent entertainment establishment along the waterfront, attracting visitors with its games, restaurants, and lavish events.",
    ),
    loc(
      "Seafare Aquarium",
      "A public aquarium showcasing the extraordinary diversity of aquatic Pokémon found throughout Geminos and beyond.",
    ),
    loc(
      "Seafare Lighthouse",
      "An enduring maritime landmark that guides vessels safely into the harbour.",
    ),
    loc(
      "Shipyard",
    ),
    loc(
      "Grand Promenade",
    ),
  ],
  notableEvents: [
    ev(
      "Sapphira Night Market",
      "Unofficially the largest market in Geminous, where ships, merchants, and traders gathered in the harbour from all over the world gather open their doors to trade their wares. Its stalls and vessels offer goods rarely found elsewhere in the region.",
    ),
  ],
  biomes: ["urban-city", "sea-shore", "oceans"],
};
