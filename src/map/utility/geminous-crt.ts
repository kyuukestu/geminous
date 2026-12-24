import L from "leaflet";
import { KM_PER_MAP_UNIT } from "@/map/utility/geography.ts";

// A Simple CRS whose distances come out in metres.
export const GeminosCRS = L.Util.extend({}, L.CRS.Simple, {
  distance(a: L.LatLng, b: L.LatLng) {
    return Math.hypot(b.lat - a.lat, b.lng - a.lng) * KM_PER_MAP_UNIT * 1000;
  },
}) as L.CRS;
