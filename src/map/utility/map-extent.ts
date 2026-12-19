// The single source of truth for the map's size.
// Every value here is in map units: lat = MAP_HEIGHT - y, lng = x.

// The reference image the landmasses were traced against.
export const MAP_WIDTH = 1086;
export const MAP_HEIGHT = 1448;

// The area the user can pan across.
export const PAN_EDGES = {
  south: -850,
  north: 2800,
  west: -1000,
  east: 2500,
} as const;

export const PAN_WIDTH = PAN_EDGES.east - PAN_EDGES.west; // 3500
export const PAN_HEIGHT = PAN_EDGES.north - PAN_EDGES.south; // 3250

// What the user sees on load (Leaflet clamps it to the minimum zoom).
export const INITIAL_FOCUS_EDGES = {
  south: -780,
  north: 1300,
  west: -900,
  east: 2300,
} as const;
