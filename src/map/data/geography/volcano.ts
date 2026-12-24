import type { GeographicArea } from "@map/types/geographic-feature.ts";
import { ribbon, smoothPath } from "@map/data/geography/valleys.ts";
import { ellipse, type Point, toIslandPoint } from "@map/data/geography/island-geometry.ts";

const C = toIslandPoint([358, 362]); // widest point of the island range

const FLOWS = [
  { angle: 20, length: 105, width: 26 },
  { angle: 140, length: 80, width: 22 },
  { angle: 255, length: 95, width: 24 },
];

const flow = ({ angle, length, width }: (typeof FLOWS)[number], k: number): GeographicArea => {
  const a = (angle * Math.PI) / 180;
  const bend = (k % 2 ? 1 : -1) * 0.35;
  const ctrl: Point[] = [0, 0.35, 0.7, 1].map((f) => {
    const aa = a + bend * f * f;
    return [C[0] + Math.cos(aa) * length * f, C[1] + Math.sin(aa) * length * f] as Point;
  });
  return {
    id: `volcano-flow-${k}`,
    name: "Lava Flow",
    type: "lava",
    coordinates: ribbon(smoothPath(ctrl, 12), width, 200 + k),
  };
};

export const volcanoAreas: GeographicArea[] = [
  {
    id: "volcano-ash",
    name: "Ashfall",
    type: "ash",
    coordinates: ellipse(C, 100, 90, 4, 0.35, 48),
  },
  {
    id: "volcano-cone",
    name: "Mount Cinder",
    type: "volcano",
    coordinates: ellipse(C, 58, 52, 9, 0.28, 40),
  },
  ...FLOWS.map(flow),
  {
    id: "volcano-crater",
    name: "Mount Cinder",
    type: "crater",
    coordinates: ellipse(C, 13, 12, 2, 0.15, 20),
  },
  {
    id: "volcano-glow",
    name: "Mount Cinder",
    type: "lava",
    coordinates: ellipse(C, 6, 5.5, 3, 0.1, 14),
  },
];
