import L from "leaflet";
import "./measure-tools.css";
import { KM_PER_MAP_UNIT } from "@/map/utility/geography.ts";

// Rough travel speeds. They are placeholders, so edit them to suit your world.
const PACES = [
  { label: "On foot", kmPerDay: 30 },
  { label: "Horseback", kmPerDay: 60 },
  { label: "Sailing ship", kmPerDay: 150 },
];

const fmtKm = (km: number) =>
  km < 10 ? `${km.toFixed(1)} km` : `${Math.round(km).toLocaleString()} km`;

const fmtDays = (d: number) =>
  d < 1 ? "under a day" : d < 10 ? `${d.toFixed(1)} days` : `${Math.round(d)} days`;

const segmentKm = (a: L.LatLng, b: L.LatLng) =>
  Math.hypot(b.lat - a.lat, b.lng - a.lng) * KM_PER_MAP_UNIT;

export function addMeasureTool(map: L.Map): L.Control {
  const layer = L.layerGroup().addTo(map);
  const line = L.polyline([], { color: "#b3261e", weight: 3, interactive: false }).addTo(layer);
  const rubber = L.polyline([], {
    color: "#b3261e",
    weight: 2,
    dashArray: "6 6",
    opacity: 0.8,
    interactive: false,
  }).addTo(layer);

  const points: L.LatLng[] = [];
  const markers: L.CircleMarker[] = [];
  let cursor: L.LatLng | null = null;
  let active = false;

  // ---------- DOM ----------
  const container = L.DomUtil.create("div", "leaflet-bar measure-control");
  const toggle = L.DomUtil.create("a", "measure-toggle", container);
  toggle.href = "#";
  toggle.title = "Measure distance";
  toggle.setAttribute("role", "button");
  toggle.textContent = "📏";

  const panel = L.DomUtil.create("div", "measure-panel", container);
  const readout = L.DomUtil.create("div", "measure-readout", panel);
  const actions = L.DomUtil.create("div", "measure-actions", panel);
  const undoBtn = L.DomUtil.create("button", "", actions);
  const clearBtn = L.DomUtil.create("button", "", actions);
  const doneBtn = L.DomUtil.create("button", "", actions);
  undoBtn.textContent = "Undo";
  clearBtn.textContent = "Clear";
  doneBtn.textContent = "Done";

  L.DomEvent.disableClickPropagation(container);
  L.DomEvent.disableScrollPropagation(container);

  // ---------- Measuring ----------
  const totalKm = () =>
    points.reduce((sum, p, i) => (i ? sum + segmentKm(points[i - 1], p) : 0), 0);

  function render() {
    const km = totalKm();
    const last = points[points.length - 1];
    const live = cursor && last ? segmentKm(last, cursor) : 0;

    if (!points.length) {
      readout.innerHTML = `<div class="measure-sub">Click the map to start a path</div>`;
    } else {
      const segs = points.length - 1;
      readout.innerHTML = `<div class="measure-total">${fmtKm(km)}</div>` +
        `<div class="measure-sub">${segs} segment${segs === 1 ? "" : "s"}` +
        (live > 0 ? ` · +${fmtKm(live)} to cursor` : "") +
        `</div>` +
        (km > 0
          ? `<table class="measure-paces">${
            PACES.map(
              (p) => `<tr><td>${p.label}</td><td>${fmtDays(km / p.kmPerDay)}</td></tr>`,
            ).join("")
          }</table>`
          : "");
    }
    undoBtn.disabled = clearBtn.disabled = points.length === 0;
  }

  function addPoint(latlng: L.LatLng) {
    const cumulative = totalKm() +
      (points.length ? segmentKm(points[points.length - 1], latlng) : 0);
    points.push(latlng);

    const marker = L.circleMarker(latlng, {
      radius: 4,
      color: "#b3261e",
      weight: 2,
      fillColor: "#fff",
      fillOpacity: 1,
      interactive: false,
    }).bindTooltip(points.length === 1 ? "Start" : fmtKm(cumulative), {
      permanent: true,
      direction: "top",
      offset: [0, -4],
      className: "measure-label",
    });
    marker.addTo(layer);
    markers.push(marker);

    line.setLatLngs(points);
    rubber.setLatLngs([]);
    render();
  }

  function undo() {
    if (!points.length) return;
    points.pop();
    markers.pop()?.remove();
    line.setLatLngs(points);
    rubber.setLatLngs([]);
    render();
  }

  function clear() {
    points.length = 0;
    markers.splice(0).forEach((m) => m.remove());
    line.setLatLngs([]);
    rubber.setLatLngs([]);
    cursor = null;
    render();
  }

  const onClick = (e: L.LeafletMouseEvent) => addPoint(e.latlng);
  const onMove = (e: L.LeafletMouseEvent) => {
    cursor = e.latlng;
    const last = points[points.length - 1];
    rubber.setLatLngs(last ? [last, cursor] : []);
    render();
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") setActive(false);
    else if (e.key === "Backspace" || (e.key === "z" && (e.ctrlKey || e.metaKey))) {
      e.preventDefault();
      undo();
    }
  };

  function setActive(on: boolean) {
    if (on === active) return;
    active = on;
    container.classList.toggle("is-active", on);
    map.getContainer().classList.toggle("is-measuring", on);

    if (on) {
      map.doubleClickZoom.disable(); // double-click shouldn't zoom while placing points
      map.on("click", onClick);
      map.on("mousemove", onMove);
      document.addEventListener("keydown", onKey);
      render();
    } else {
      map.doubleClickZoom.enable();
      map.off("click", onClick);
      map.off("mousemove", onMove);
      document.removeEventListener("keydown", onKey);
      clear();
    }
  }

  L.DomEvent.on(toggle, "click", (e) => {
    L.DomEvent.preventDefault(e);
    setActive(!active);
  });
  L.DomEvent.on(undoBtn, "click", undo);
  L.DomEvent.on(clearBtn, "click", clear);
  L.DomEvent.on(doneBtn, "click", () => setActive(false));

  const MeasureControl = L.Control.extend({
    onAdd: () => container,
    onRemove: () => setActive(false),
  });
  const control = new MeasureControl({ position: "topleft" });
  control.addTo(map);
  return control;
}
