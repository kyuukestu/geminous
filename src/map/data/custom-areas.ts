import type { AreaSpec } from "../types/zones.ts";
import { organic } from "./geography/island-geometry.ts";

export const CUSTOM_AREAS: AreaSpec[] = [
  // ---------- Open water ----------
  {
    id: "frostwater-sea",
    name: "The Frostwater Sea",
    sea: true,
    biomes: ["glacial-water", "oceans"],
    levelRange: [26, 34],
    size: 50,
    shapes: [[[-1000, -1350], [2500, -1350], [2500, -800], [-1000, -800]]],
  },
  {
    id: "western-ocean",
    name: "The Western Ocean",
    sea: true,
    biomes: ["oceans"],
    levelRange: [20, 30],
    size: 45,
    shapes: [[[-1000, -800], [-570, -800], [-570, 945], [-1000, 950]]],
  },
  {
    id: "harrow-strait",
    name: "The Harrow Strait",
    sea: true,
    biomes: ["oceans", "sea-shore"],
    levelRange: [14, 22],
    size: 40,
    shapes: [[
      // island side, west to east
      [-570, 600],
      [-300, 590],
      [-100, 575],
      [40, 640],
      [200, 665],
      [300, 665],
      [430, 700],
      [520, 670],
      [640, 575],
      [700, 520],
      [800, 470],
      [900, 440],
      [1000, 380],
      [1100, 370],
      // continent side, east to west
      [1100, 495],
      [1000, 550],
      [900, 610],
      [830, 650],
      [740, 630],
      [690, 700],
      [620, 800],
      [540, 820],
      [480, 805],
      [410, 795],
      [350, 835],
      [270, 855],
      [200, 880],
      [100, 915],
      [0, 935],
      [-300, 940],
      [-570, 945],
    ]],
  },
  {
    id: "sunrise-sea",
    name: "The Sunrise Sea",
    sea: true,
    biomes: ["oceans"],
    weather: ["thunderstorm"],
    levelRange: [22, 32],
    size: 45,
    shapes: [[[1800, -800], [2500, -800], [2500, 440], [1800, 440]]],
  },

  // ---------- Polar islands (region set by hand: the centroid is open sea) ----------
  {
    id: "frostholm",
    name: "Frostholm",
    region: "north",
    terrain: ["polar-isle-0", "polar-rock-0"],
    biomes: ["tundra", "glacial-water", "arctic-mountains", "ice-caves"],
    levelRange: [26, 34],
    size: 40,
  },
  {
    id: "whitecap-rimeholt",
    name: "Whitecap and Rimeholt",
    region: "north",
    terrain: ["polar-isle-1", "polar-isle-2", "polar-rock-1", "polar-rock-2"],
    biomes: ["tundra", "glacial-water", "sea-shore"],
    levelRange: [24, 32],
    size: 35,
  },
  {
    id: "outer-islets",
    name: "The Outer Islets",
    region: "north",
    terrain: [
      "polar-isle-3",
      "polar-isle-4",
      "polar-isle-5",
      "polar-isle-6",
      "polar-isle-7",
      "polar-isle-8",
      "polar-isle-9",
      "polar-rock-6",
    ],
    biomes: ["glacial-water", "tundra"],
    levelRange: [24, 30],
    size: 30,
  },

  // ---------- Sections of the landmasses that no terrain polygon covers ----------
  // Island sections use `organic`: control points in the reference image's pixels, kept off the sea.
  {
    id: "cantara-shore",
    name: "The Cantara Shore",
    biomes: ["lakes", "wetland", "grasslands", "forests"],
    levelRange: [22, 30],
    size: 55,
    shapes: [
      organic([[415, 255], [470, 240], [530, 255], [565, 300], [548, 355], [490, 385], [430, 365], [
        405,
        310,
      ]], 91),
    ],
  },
  {
    id: "northern-moors",
    name: "The Northern Moors",
    biomes: ["hills", "grasslands", "tundra", "sub-alpine-forest"],
    levelRange: [22, 30],
    size: 50,
    shapes: [
      organic(
        [[360, 175], [430, 150], [510, 155], [560, 190], [540, 235], [470, 230], [400, 215]],
        92,
      ),
    ],
  },
  // The coastal strip west of the meadows, between the sea and the desert.
  {
    id: "westfold-coast",
    name: "The Westfold Coast",
    biomes: ["sea-shore", "grasslands", "steppes"],
    levelRange: [10, 18],
    size: 45,
    shapes: [[[-1000, 1100], [-700, 1105], [-450, 1110], [-300, 1095], [-300, 1165], [-450, 1160], [
      -700,
      1165,
    ], [-1000, 1165]]],
  },
];
