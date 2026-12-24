import L from "leaflet";
import "./settlement-layer.css";

import type { Settlement, SettlementType } from "../../types/settlement.ts";
import { toLeafletCoordinate } from "../coordinate-converter.ts";
import { MAP_HEIGHT } from "../map-extent.ts";
import { settlementIconSvg } from "../settlement-icons.ts";

const ICON_SIZE: Record<SettlementType, number> = { city: 40, town: 32, village: 26 };

// Bigger settlements draw above smaller ones where they overlap.
const STACK: Record<SettlementType, number> = { city: 300, town: 200, village: 100 };

// Zoom below which a type is hidden, so the zoomed-out map stays readable.
// Cities are always shown. Tune these to taste.
const HIDE_BELOW_ZOOM = { town: -1.0, village: -0.5 } as const;

function createMarker(
  map: L.Map,
  settlement: Settlement,
  onSelect: (s: Settlement) => void,
): L.Marker {
  const size = ICON_SIZE[settlement.type];

  const marker = L.marker(toLeafletCoordinate(settlement.coordinates, MAP_HEIGHT), {
    icon: L.divIcon({
      className: `settlement-marker settlement-marker--${settlement.type}`,
      html: `<div class="settlement-marker-icon">${settlementIconSvg(settlement.type)}</div>`,
      iconSize: [size, size],
      iconAnchor: [size / 2, size / 2],
      tooltipAnchor: [size / 2, 0],
    }),
    keyboard: true, // focusable; Enter triggers "click"
    riseOnHover: true,
    zIndexOffset: STACK[settlement.type],
    // Let clicks reach the map too, so the measure tool can start or end a path on a settlement.
    bubblingMouseEvents: true,
  });

  // The name appears only on hover (or keyboard focus).
  marker.bindTooltip(settlement.name, {
    direction: "auto",
    offset: [6, 0],
    opacity: 1,
    className: "settlement-label",
  });

  marker.on("add", () => {
    const el = marker.getElement();
    if (!el) return;
    el.setAttribute("role", "button");
    el.setAttribute("aria-label", `${settlement.name}, ${settlement.type}`);
    el.addEventListener("focus", () => {
      if (el.matches(":focus-visible")) marker.openTooltip();
    });
    el.addEventListener("blur", () => marker.closeTooltip());
  });

  marker.on("click", () => {
    // While measuring, the click belongs to the measure tool.
    const cls = map.getContainer().classList;
    if (cls.contains("is-measuring") || cls.contains("is-picking")) return;
    marker.closeTooltip();
    onSelect(settlement);
  });

  return marker;
}

export function addSettlementLayer(
  map: L.Map,
  settlements: Settlement[],
  onSelect: (s: Settlement) => void,
): L.LayerGroup {
  const group = L.layerGroup(settlements.map((s) => createMarker(map, s, onSelect)));

  const updateVisibility = () => {
    const zoom = map.getZoom();
    const el = map.getContainer();
    el.classList.toggle("hide-towns", zoom < HIDE_BELOW_ZOOM.town);
    el.classList.toggle("hide-villages", zoom < HIDE_BELOW_ZOOM.village);
  };
  map.on("zoomend", updateVisibility);
  map.whenReady(updateVisibility);

  return group.addTo(map);
}
