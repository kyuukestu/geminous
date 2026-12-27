import L from "leaflet";
import "./layer-manager.css";

export interface LayerDef {
  id: string; // stable and unique: it is the persistence key
  label: string;
  group: string; // panel section; groups appear in the order they are first used
  defaultOn?: boolean; // default true
}

// Bump the version if you ever change the meaning of saved ids.
const KEY = "geminos.map.layers.v1";

interface Saved {
  visible: Record<string, boolean>; // only layers the user has explicitly toggled
  open: boolean; // is the panel expanded
}

function load(): Saved {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (p && typeof p === "object") {
      return {
        visible: p.visible && typeof p.visible === "object" ? p.visible : {},
        open: !!p.open,
      };
    }
  } catch { /* storage unavailable or corrupt: use defaults */ }
  return { visible: {}, open: false };
}

function save(s: Saved) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch { /* private mode, quota */ }
}

export function createLayerManager(map: L.Map, position: L.ControlPosition = "topright") {
  const state = load();
  const entries: { def: LayerDef; layer: L.Layer }[] = [];
  const listeners: (() => void)[] = [];
  const emit = () => listeners.forEach((f) => f());

  // Untouched layers follow their default, so changing a default later still takes effect.
  const isOn = (d: LayerDef) => state.visible[d.id] ?? d.defaultOn ?? true;

  function apply(e: (typeof entries)[number]) {
    const on = isOn(e.def);
    if (on && !map.hasLayer(e.layer)) e.layer.addTo(map);
    else if (!on && map.hasLayer(e.layer)) map.removeLayer(e.layer);
  }

  function set(ids: string[], on: boolean) {
    entries.filter((e) => ids.includes(e.def.id)).forEach((e) => {
      state.visible[e.def.id] = on;
      apply(e);
    });
    save(state);
    render();
    emit();
  }

  // ---------- Panel ----------
  const container = L.DomUtil.create("div", "leaflet-bar layer-control");
  const toggle = L.DomUtil.create("a", "layer-toggle", container) as HTMLAnchorElement;
  toggle.href = "#";
  toggle.title = "Map layers";
  toggle.setAttribute("role", "button");
  toggle.textContent = "🗺";
  const panel = L.DomUtil.create("div", "layer-panel", container);
  const list = L.DomUtil.create("div", "layer-list", panel);
  const actions = L.DomUtil.create("div", "layer-actions", panel);
  const allBtn = L.DomUtil.create("button", "", actions);
  const noneBtn = L.DomUtil.create("button", "", actions);
  const resetBtn = L.DomUtil.create("button", "", actions);
  [allBtn.textContent, noneBtn.textContent, resetBtn.textContent] = [
    "Show all",
    "Hide all",
    "Reset",
  ];
  [allBtn, noneBtn, resetBtn].forEach((b) => ((b as HTMLButtonElement).type = "button"));

  L.DomEvent.disableClickPropagation(container);
  L.DomEvent.disableScrollPropagation(container);

  const syncOpen = () => container.classList.toggle("is-open", state.open);
  L.DomEvent.on(toggle, "click", (ev) => {
    L.DomEvent.preventDefault(ev);
    state.open = !state.open;
    save(state);
    syncOpen();
  });
  const all = () => entries.map((e) => e.def.id);
  L.DomEvent.on(allBtn, "click", () => set(all(), true));
  L.DomEvent.on(noneBtn, "click", () => set(all(), false));
  L.DomEvent.on(resetBtn, "click", () => {
    state.visible = {};
    save(state);
    entries.forEach(apply);
    render();
  });

  function checkbox(parent: HTMLElement, text: string, checked: boolean, cls = "") {
    const label = L.DomUtil.create("label", cls, parent);
    const input = L.DomUtil.create("input", "", label) as HTMLInputElement;
    input.type = "checkbox";
    input.checked = checked;
    const span = L.DomUtil.create("span", "", label);
    span.textContent = text;
    return input;
  }

  function render() {
    list.replaceChildren();
    const groups = new Map<string, typeof entries>();
    entries.forEach((e) => groups.set(e.def.group, [...(groups.get(e.def.group) ?? []), e]));
    emit();

    for (const [name, items] of groups) {
      const section = L.DomUtil.create("section", "layer-group", list);
      const onCount = items.filter((e) => isOn(e.def)).length;
      const head = checkbox(section, name, onCount === items.length, "layer-group-head");
      head.indeterminate = onCount > 0 && onCount < items.length;
      head.addEventListener("change", () => set(items.map((e) => e.def.id), head.checked));

      for (const e of items) {
        const box = checkbox(section, e.def.label, isOn(e.def), "layer-row");
        box.addEventListener("change", () => set([e.def.id], box.checked));
      }
    }
  }

  const Control = L.Control.extend({ onAdd: () => container });
  let mounted = false;

  return {
    // Register a layer. It is added to or removed from the map according to the saved state.
    // It doesn't matter whether the layer is already on the map.
    add(def: LayerDef, layer: L.Layer) {
      if (entries.some((e) => e.def.id === def.id)) {
        throw new Error(`Duplicate layer id "${def.id}"`);
      }
      const entry = { def, layer };
      entries.push(entry);
      apply(entry);
      if (mounted) render();
      return layer;
    },
    // Call once after the last add().
    mount() {
      if (mounted) return;
      mounted = true;
      new Control({ position }).addTo(map);
      syncOpen();
      render();
    },
    isVisible: (id: string) => {
      const e = entries.find((x) => x.def.id === id);
      return !!e && map.hasLayer(e.layer);
    },
    onChange: (fn: () => void) => {
      listeners.push(fn);
    },
  };
}
