import L from "leaflet";
import "./coordinate-tool.css";
import { MAP_HEIGHT, MAP_WIDTH } from "@/map/utility/map-extent.ts";
// Adjust the path to wherever northern-island.ts lives.
import { ANCHOR, SCALE } from "@/map/data/landmasses/northern-island.ts";

type Mode = "map" | "island";

// Map coordinates are the [x, y] used by `settlements` and the continent's features.
// Island coordinates are the reference-image pixels used by the island's features
// (they go through toIslandPoint), so you can paste them straight into island-terrain.ts.
const convert = (lat: number, lng: number, mode: Mode): [number, number] => {
  const x = lng;
  const y = MAP_HEIGHT - lat;
  return mode === "map" ? [Math.round(x), Math.round(y)] : [
    Math.round(ANCHOR[0] + (x - ANCHOR[0]) / SCALE),
    Math.round(ANCHOR[1] + (y - ANCHOR[1]) / SCALE),
  ];
};

const fmt = ([x, y]: [number, number]) => `[${x}, ${y}]`;

// A round spacing (1, 2, 5 x 10^n) that is at least `minUnits` wide.
function niceStep(minUnits: number): number {
  const pow = 10 ** Math.floor(Math.log10(minUnits));
  for (const m of [1, 2, 5, 10]) if (m * pow >= minUnits) return m * pow;
  return 10 * pow;
}

export function addCoordinateTool(map: L.Map): L.Control {
  let active = false;
  let gridOn = true;
  let mode: Mode = "map";
  let frame = 0;
  const picks: string[] = [];
  const pickMarkers = L.layerGroup().addTo(map);

  // ---------- Grid canvas ----------
  const canvas = document.createElement("canvas");
  canvas.className = "coord-grid";
  map.getContainer().appendChild(canvas);

  function drawGrid() {
    const size = map.getSize();
    const dpr = globalThis.devicePixelRatio || 1;
    canvas.width = size.x * dpr;
    canvas.height = size.y * dpr;
    canvas.style.display = active && gridOn ? "block" : "none";
    if (!(active && gridOn)) return;

    const ctx = canvas.getContext("2d")!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size.x, size.y);

    const b = map.getBounds();
    const xMin = b.getWest();
    const xMax = b.getEast();
    const yMin = MAP_HEIGHT - b.getNorth();
    const yMax = MAP_HEIGHT - b.getSouth();
    const pxPerUnit = map.getZoomScale(map.getZoom(), 0);
    const step = niceStep(70 / pxPerUnit);
    const toPx = (x: number, y: number) => map.latLngToContainerPoint([MAP_HEIGHT - y, x]);

    ctx.font = "11px system-ui, sans-serif";
    ctx.lineWidth = 1;

    const label = (text: string, x: number, y: number, align: CanvasTextAlign) => {
      ctx.textAlign = align;
      ctx.lineWidth = 3;
      ctx.strokeStyle = "rgba(255,255,255,0.85)";
      ctx.strokeText(text, x, y);
      ctx.fillStyle = "#1d2a33";
      ctx.fillText(text, x, y);
      ctx.lineWidth = 1;
    };

    for (let x = Math.ceil(xMin / step) * step; x <= xMax; x += step) {
      const px = Math.round(toPx(x, 0).x) + 0.5;
      ctx.strokeStyle = Math.round(x / step) % 5 === 0
        ? "rgba(20,40,60,0.55)"
        : "rgba(20,40,60,0.25)";
      ctx.beginPath();
      ctx.moveTo(px, 0);
      ctx.lineTo(px, size.y);
      ctx.stroke();
      label(String(Math.round(x)), px + 3, 12, "left");
    }
    for (let y = Math.ceil(yMin / step) * step; y <= yMax; y += step) {
      const py = Math.round(toPx(0, y).y) + 0.5;
      ctx.strokeStyle = Math.round(y / step) % 5 === 0
        ? "rgba(20,40,60,0.55)"
        : "rgba(20,40,60,0.25)";
      ctx.beginPath();
      ctx.moveTo(0, py);
      ctx.lineTo(size.x, py);
      ctx.stroke();
      label(String(Math.round(y)), size.x - 4, py - 3, "right");
    }

    // The reference image's footprint, so you can see where your tracing lines up.
    const a = toPx(0, 0);
    const c = toPx(MAP_WIDTH, MAP_HEIGHT);
    ctx.setLineDash([8, 6]);
    ctx.strokeStyle = "rgba(190,110,20,0.9)";
    ctx.lineWidth = 2;
    ctx.strokeRect(a.x, a.y, c.x - a.x, c.y - a.y);
    ctx.setLineDash([]);
  }

  const scheduleDraw = () => {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      drawGrid();
    });
  };

  // ---------- DOM ----------
  const container = L.DomUtil.create("div", "leaflet-bar coord-control");
  const toggle = L.DomUtil.create("a", "coord-toggle", container);
  toggle.href = "#";
  toggle.title = "Coordinates and grid";
  toggle.setAttribute("role", "button");
  toggle.textContent = "📍";

  const panel = L.DomUtil.create("div", "coord-panel", container);
  panel.innerHTML = `
    <div class="coord-live" data-live>X: ---  Y: ---</div>
    <label class="coord-row">Coordinates
      <select data-mode>
        <option value="map">Map</option>
        <option value="island">Island image px</option>
      </select>
    </label>
    <label class="coord-row coord-check"><input type="checkbox" data-grid checked> Show grid</label>
    <div class="coord-hint" data-hint>Click the map to copy a point</div>
    <ol class="coord-picks" data-picks></ol>
    <div class="coord-actions">
      <button type="button" data-copyall>Copy all</button>
      <button type="button" data-clear>Clear</button>
    </div>`;
  const q = <T extends HTMLElement>(sel: string) => panel.querySelector(sel) as T;
  const liveEl = q<HTMLDivElement>("[data-live]");
  const hintEl = q<HTMLDivElement>("[data-hint]");
  const picksEl = q<HTMLOListElement>("[data-picks]");
  const modeEl = q<HTMLSelectElement>("[data-mode]");
  const gridEl = q<HTMLInputElement>("[data-grid]");

  L.DomEvent.disableClickPropagation(container);
  L.DomEvent.disableScrollPropagation(container);

  // ---------- Behaviour ----------
  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      hintEl.textContent = `Copied ${text.includes("\n") ? "all picks" : text}`;
    } catch {
      hintEl.textContent = "Couldn't access the clipboard. Copy from the list below.";
    }
  };

  function renderPicks() {
    picksEl.innerHTML = picks.map((p) => `<li data-pick="${p}">${p}</li>`).join("");
  }

  const onMove = (e: L.LeafletMouseEvent) => {
    const [x, y] = convert(e.latlng.lat, e.latlng.lng, mode);
    liveEl.textContent = `X: ${x}   Y: ${y}`;
  };

  const onClick = (e: L.LeafletMouseEvent) => {
    if (map.getContainer().classList.contains("is-measuring")) return; // the measure tool owns clicks
    const text = fmt(convert(e.latlng.lat, e.latlng.lng, mode));
    picks.push(text);
    if (picks.length > 10) picks.shift();
    renderPicks();
    L.circleMarker(e.latlng, {
      radius: 5,
      color: "#0b5cad",
      weight: 2,
      fillColor: "#fff",
      fillOpacity: 1,
      interactive: false,
    }).addTo(pickMarkers);
    void copy(text);
  };

  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape" && !(document.querySelector("dialog[open]"))) setActive(false);
  };

  function setActive(on: boolean) {
    if (on === active) return;
    active = on;
    container.classList.toggle("is-active", on);
    map.getContainer().classList.toggle("is-picking", on);
    if (on) {
      map.on("mousemove", onMove);
      map.on("click", onClick);
      map.on("move zoom resize", scheduleDraw);
      document.addEventListener("keydown", onKey);
    } else {
      map.off("mousemove", onMove);
      map.off("click", onClick);
      map.off("move zoom resize", scheduleDraw);
      document.removeEventListener("keydown", onKey);
      pickMarkers.clearLayers();
      picks.length = 0;
      renderPicks();
    }
    drawGrid();
  }

  L.DomEvent.on(toggle, "click", (e) => {
    L.DomEvent.preventDefault(e);
    setActive(!active);
  });
  modeEl.addEventListener("change", () => {
    mode = modeEl.value as Mode;
    hintEl.textContent = mode === "island"
      ? "Island image px: paste into island-terrain.ts"
      : "Map units: paste into settlements.ts";
  });
  gridEl.addEventListener("change", () => {
    gridOn = gridEl.checked;
    drawGrid();
  });
  picksEl.addEventListener("click", (e) => {
    const li = (e.target as HTMLElement).closest("li");
    if (li) void copy(li.dataset.pick!);
  });
  q<HTMLButtonElement>("[data-copyall]").addEventListener("click", () => {
    if (picks.length) void copy(picks.join(",\n"));
  });
  q<HTMLButtonElement>("[data-clear]").addEventListener("click", () => {
    picks.length = 0;
    pickMarkers.clearLayers();
    renderPicks();
  });

  const CoordinateControl = L.Control.extend({
    onAdd: () => container,
    onRemove: () => {
      setActive(false);
      canvas.remove();
    },
  });
  const control = new CoordinateControl({ position: "topleft" });
  control.addTo(map);
  return control;
}
