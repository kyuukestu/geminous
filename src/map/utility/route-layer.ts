import L from "leaflet";
import type { Route } from "@map/types/routes.ts";
import { toLeafletCoordinate } from "@map/utility/coordinate-converter.ts";
import { MAP_HEIGHT } from "@map/utility/map-extent.ts";
import { BIOME_COLORS, DEFAULT_ROUTE_COLOR } from "@map/data/biomes/biome-colors.ts";

const PANE = "routes";

export function addRouteLayer(
  map: L.Map,
  routes: Route[],
  onSelect: (route: Route, legIndex: number) => void,
): L.LayerGroup {
  map.createPane(PANE).style.zIndex = "420";

  const polys = routes.flatMap((route) =>
    route.legs.map((leg) => {
      const fill = BIOME_COLORS[leg.zone.biomes[0]] ?? DEFAULT_ROUTE_COLOR;
      const stormy = !!leg.zone.weather?.length;
      const base: L.PathOptions = {
        pane: PANE,
        fillColor: fill,
        fillOpacity: 0.3,
        color: stormy ? "#e0b21f" : fill,
        weight: stormy ? 2 : 1.5,
        dashArray: stormy ? "2 4" : "6 4",
      };
      const poly = L.polygon(leg.coordinates.map((c) => toLeafletCoordinate(c, MAP_HEIGHT)), base);
      const title = `${route.number ? `Route ${route.number}: ` : ""}${route.name}`;
      poly.bindTooltip(route.legs.length > 1 ? `${title} · ${leg.name}` : title, {
        sticky: true,
        className: "settlement-label",
      });
      poly.on("mouseover", () => poly.setStyle({ fillOpacity: 0.5, weight: 2.5 }));
      poly.on("mouseout", () => poly.setStyle(base));
      poly.on("click", () => {
        const cls = map.getContainer().classList;
        if (cls.contains("is-measuring") || cls.contains("is-picking")) return;
        onSelect(route, leg.index);
      });
      return poly;
    })
  );
  return L.layerGroup(polys).addTo(map);
}
