import type { Landmass } from "../../types/landmass.ts";

type Point = [number, number];

// Tuning knobs
export const SCALE = 2.5;
export const ANCHOR: Point = [400, 650]; // this point stays fixed; everything else scales away from it

// Outline traced from the reference image (original pixel coordinates)
const traced: Point[] = [
  // Western peninsula (north side)
  [28, 268],
  [45, 248],
  [80, 218],
  [120, 208],
  [148, 188],
  [160, 168],
  [195, 152],
  [228, 150],
  [262, 166],
  [298, 142],
  [318, 122],
  // Northern headland
  [348, 116],
  [382, 98],
  [405, 84],
  [440, 78],
  [470, 92],
  [500, 96],
  [522, 102],
  [520, 135],
  [536, 165],
  [580, 185],
  [612, 200],
  [612, 225],
  // Central inlet
  [585, 248],
  [565, 272],
  [590, 290],
  [625, 275],
  [665, 262],
  [705, 244],
  // Northeastern spit
  [738, 222],
  [744, 190],
  [742, 165],
  [758, 156],
  [776, 178],
  [782, 205],
  // Eastern desert coast
  [805, 228],
  [855, 242],
  [905, 264],
  [928, 282],
  [946, 298],
  [938, 318],
  [916, 340],
  [906, 365],
  [882, 392],
  [860, 420],
  [832, 445],
  [808, 468],
  // Southeastern coast
  [770, 486],
  [745, 492],
  [705, 512],
  [662, 502],
  [640, 516],
  [610, 530],
  [586, 556],
  [560, 560],
  [540, 545],
  [518, 572],
  [492, 586],
  [490, 604],
  // Southern tip
  [470, 622],
  [440, 642],
  [410, 656],
  [385, 652],
  [350, 642],
  [312, 640],
  [280, 636],
  [255, 625],
  // Southwestern / western coast
  [244, 592],
  [226, 562],
  [230, 532],
  [214, 502],
  [190, 492],
  [140, 490],
  [112, 446],
  [108, 420],
  [130, 402],
  [150, 380],
  [142, 366],
  [150, 330],
  [152, 300],
  [160, 278],
  [120, 268],
  [70, 268],
  [40, 276],
];

export const toIslandPoint = ([x, y]: Point): Point => [
  Math.round(ANCHOR[0] + (x - ANCHOR[0]) * SCALE),
  Math.round(ANCHOR[1] + (y - ANCHOR[1]) * SCALE),
];

export const northernIsland: Landmass = {
  id: "northern-island",
  name: "Northern Island",
  coordinates: traced.map(([x, y]): Point => [
    Math.round(ANCHOR[0] + (x - ANCHOR[0]) * SCALE),
    Math.round(ANCHOR[1] + (y - ANCHOR[1]) * SCALE),
  ]),
};
