import type { GeographicLine } from "@map/types/geographic-feature.ts";
import { buildRiver } from "@map/data/geography/hydrology.ts";
import { keepInside, type Point, toIslandPoint } from "@map/data/geography/island-geometry.ts";

// Waypoints are in reference-image pixels, like the rest of the island features.
const MEANDER = 18; // lower than the continent's rivers, because the island is narrower

// Closest point on a polyline, so tributaries join the real (meandered) river.
function nearestOn(path: Point[], p: Point): Point {
  let best = path[0];
  let bestD = Infinity;
  for (let i = 0; i < path.length - 1; i++) {
    const [ax, ay] = path[i];
    const [bx, by] = path[i + 1];
    const dx = bx - ax;
    const dy = by - ay;
    const t = Math.max(
      0,
      Math.min(1, ((p[0] - ax) * dx + (p[1] - ay) * dy) / (dx * dx + dy * dy || 1)),
    );
    const q: Point = [ax + t * dx, ay + t * dy];
    const d = Math.hypot(p[0] - q[0], p[1] - q[1]);
    if (d < bestD) {
      bestD = d;
      best = q;
    }
  }
  return [Math.round(best[0]), Math.round(best[1])];
}

// Meander, then keep every inner point on land. The two ends stay exactly where they were placed.
function course(mapPoints: Point[], seed: number): Point[] {
  const path = buildRiver(mapPoints, seed, MEANDER);
  const last = path.length - 1;
  return path.map((p, i) => (i === 0 || i === last ? p : keepInside([p], 4)[0]));
}

// ---------- Main river: Greywater ----------
// Source in the Greywater Vale -> through the centre of Lake Cantara (the lake draws on top,
// so the river disappears inside it) -> out of the east shore -> the bay on the north coast.
const MAIN: Point[] = [
  [428, 465],
  [452, 430],
  [446, 392],
  [462, 352],
  [470, 310],
  [526, 308],
  [560, 296],
  [590, 290], // the last point is a vertex of the traced coast
];

const mainPath = course(MAIN.map(toIslandPoint), 21);

export const islandRivers: GeographicLine[] = [
  { id: "greywater", name: "Greywater River", type: "river", weight: 4, coordinates: mainPath },
];

// ---------- Tributaries ----------
// The last point of each is where it should join. It is snapped onto the main river's actual path.
function tributary(
  id: string,
  name: string,
  pts: Point[],
  seed: number,
  weight = 2.5,
): GeographicLine {
  const mapPts = pts.map(toIslandPoint);
  mapPts[mapPts.length - 1] = nearestOn(mainPath, mapPts[mapPts.length - 1]);
  return { id, name, type: "river", weight, coordinates: course(mapPts, seed) };
}

islandRivers.push(
  tributary("cinder-run", "Cinder Run", [[392, 405], [415, 414], [437, 420], [449, 412]], 22),
  tributary("thornwater", "Thornwater", [[668, 455], [620, 435], [560, 420], [505, 395], [
    462,
    362,
  ]], 23),
  tributary("rimewater", "Rimewater", [[440, 150], [455, 198], [462, 250], [470, 310]], 24),
  tributary(
    "southwood-beck",
    "Southwood Beck",
    [[495, 550], [478, 520], [455, 490], [436, 458]],
    25,
    2,
  ),
);
