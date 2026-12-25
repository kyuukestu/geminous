import L from "leaflet";
import type { Route } from "@map/types/routes.ts";
import { toLeafletCoordinate } from "./coordinate-converter.ts";
import { MAP_HEIGHT } from "./map-extent.ts";
import { BIOME_COLORS, DEFAULT_ROUTE_COLOR } from "@map/data/biomes/biome-colors.ts";

const PANE = "routes";

export function addRouteLayer(
  map: L.Map,
  routes: Route[],
  onSelect: (r: Route) => void,
): L.LayerGroup {
  map.createPane(PANE).style.zIndex = "420";

  const group = L.layerGroup(
    routes.map((route) => {
      // Tint from the route's first biome.
      const color = BIOME_COLORS[route.biomes[0]] ?? DEFAULT_ROUTE_COLOR;
      const base: L.PathOptions = {
        pane: PANE,
        color,
        weight: 1.5,
        dashArray: "6 4",
        fillColor: color,
        fillOpacity: 0.3,
      };

      const poly = L.polygon(
        route.coordinates.map((c) => toLeafletCoordinate(c, MAP_HEIGHT)),
        base,
      );
      poly.bindTooltip(route.number ? `Route ${route.number}: ${route.name}` : route.name, {
        sticky: true,
        className: "settlement-label",
      });
      poly.on("mouseover", () => poly.setStyle({ fillOpacity: 0.5, weight: 2.5 }));
      poly.on("mouseout", () => poly.setStyle(base));
      poly.on("click", () => {
        const cls = map.getContainer().classList;
        if (cls.contains("is-measuring") || cls.contains("is-picking")) return;
        onSelect(route);
      });
      return poly;
    }),
  );
  return group.addTo(map);
}
