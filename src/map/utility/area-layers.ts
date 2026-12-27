import L from "leaflet";
import type { Area } from "../types/zones.ts";
import { toLeafletCoordinate } from "./coordinate-converter.ts";
import { MAP_HEIGHT } from "./map-extent.ts";

const PANE = "areas";

type Pt = [number, number];
const shoelace = (p: Pt[]) =>
  p.reduce((s, [x1, y1], i) => {
    const [x2, y2] = p[(i + 1) % p.length];
    return s + x1 * y2 - x2 * y1;
  }, 0) / 2;
const extent = (a: Area) => a.shapes.reduce((s, sh) => s + Math.abs(shoelace(sh)), 0);

export function addAreaLayer(
  map: L.Map,
  areas: Area[],
  onSelect: (a: Area) => void,
  isActive: (a: Area) => boolean = () => true,
) {
  map.getPane(PANE) ?? (map.createPane(PANE).style.zIndex = "410");
  const group = L.layerGroup();

  const entries = [...areas].sort((a, b) => extent(b) - extent(a)).map((area) => {
    const color = area.sea ? "#2f8fd8" : "#d49a00";

    // Visible at rest: a thin dotted outline and a faint wash.
    const idle: L.PathOptions = {
      pane: PANE,
      stroke: true,
      color,
      weight: 1.5,
      opacity: 0.6,
      dashArray: "2 6",
      lineCap: "round",
      fillColor: color,
      fillOpacity: 0.06,
    };

    // Hover: a solid, thicker outline and a stronger wash.
    const hover: L.PathOptions = {
      weight: 3,
      opacity: 1,
      dashArray: "8 5",
      fillOpacity: 0.2,
    };

    const parts = area.shapes.map((shape) =>
      L.polygon(shape.map((c) => toLeafletCoordinate(c, MAP_HEIGHT)), idle)
    );
    const setAll = (style: L.PathOptions) => parts.forEach((p) => p.setStyle(style));
    parts.forEach((p) => {
      p.bindTooltip(area.name, { sticky: true, className: "settlement-label" });
      p.on("mouseover", () => setAll(hover));
      p.on("mouseout", () => setAll(idle));
      p.on("click", () => {
        const cls = map.getContainer().classList;
        if (cls.contains("is-measuring") || cls.contains("is-picking")) return;
        onSelect(area);
      });
    });
    return { area, parts, reset: () => setAll(idle) };
  });

  const refresh = () =>
    entries.forEach(({ area, parts, reset }) => {
      if (isActive(area)) parts.forEach((p) => group.addLayer(p));
      else {
        reset(); // a removed polygon can't fire mouseout
        parts.forEach((p) => group.removeLayer(p));
      }
    });
  refresh();

  return { layer: group, refresh };
}
