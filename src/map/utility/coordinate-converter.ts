import type { LatLngTuple } from "leaflet";
import type { Coordinate } from "@/map/types/landmass.ts";

export function toLeafletCoordinate(
  [x, y]: Coordinate,
  mapHeight: number,
): LatLngTuple {
  return [mapHeight - y, x];
}

export function fromLeafletCoordinate(
  [lat, lng]: L.LatLngTuple,
  mapHeight: number,
): Coordinate {
  return [lng, mapHeight - lat];
}
