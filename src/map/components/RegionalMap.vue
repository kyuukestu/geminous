<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

import PokemonSearch from "@/map/components/PokemonSearch.vue";
import type { SearchTarget } from "@/map/utility/pokemon-search";

import type { GeographicArea } from "@map/types/geographic-feature";
import {
    MAP_HEIGHT,
    PAN_EDGES,
    INITIAL_FOCUS_EDGES,
} from "@map/utility/map-extent";
import {
    toLeafletCoordinate,
    fromLeafletCoordinate,
} from "@map/utility/coordinate-converter";
import { landmasses } from "@map/data/landmasses";
import { mountainRanges } from "@map/data/geography/mountains";
import { rainforests } from "@map/data/geography/rain-forests";
import { drylands } from "@map/data/geography/drylands";
import { deserts } from "@map/data/geography/deserts";
import { plains, blends } from "@map/data/geography/plains";
import { lakes, rivers, wetlands } from "@map/data/geography/hydrology";
import { GeminosCRS } from "@map/utility/geminous-crt";
import { addMeasureTool } from "@map/utility/measure-tools/measure-tools";
import { snowcaps, icecaps } from "@map/data/geography/snowcaps";
import {
    islandForests,
    islandArctic,
    islandSnow,
    islandMountains,
    islandLakes,
    cityAreas,
} from "@map/data/geography/island-terrain";
import { volcanoAreas } from "@map/data/geography/volcano";
import { valleys } from "@map/data/geography/valleys";
import {
    polarIslands,
    polarRocks,
    iceFloes,
} from "@map/data/geography/polar-islands";
import { islandRivers } from "@map/data/geography/island-rivers";
import { marshAreas } from "@map/data/geography/marsh";

import { settlements } from "@map/data/settlements";
import { type Settlement } from "@map/types/settlement";
import { addSettlementLayer } from "@/map/utility/settlement-layer/settlement-layer";
import { addCoordinateTool } from "@/map/utility/coordinate-tool/coordinate-tool";

// import type { Route } from "@/map/types/routes";
import type { Route } from "@map/types/routes.ts";

import { routes } from "@/map/data/routes";
import { addRouteLayer } from "@/map/utility/route-layer";

import {
    distributionReport,
    speciesAtlas,
} from "@/map/utility/route-distributiuon";

import { areas, areaAsRoute } from "@map/data/areas";
import { addAreaLayer } from "@/map/utility/area-layers";

import { createLayerManager } from "@/map/utility/layer-manager";
import type { Area } from "@map/types/zones";

const selectedRoute = ref<Route | null>(null);
const selectedLeg = ref(0);

const selectedSettlement = ref<Settlement | null>(null);

// Everything the user can pan across (lat = south/north, lng = west/east).
// Range spans lat -452 to 288 and lng -850 to 1780.
// Island (scale 2.5) spans lat ~786 to 2228 and lng ~-530 to 1765.
const PAN_BOUNDS = L.latLngBounds(
    [PAN_EDGES.south, PAN_EDGES.west],
    [PAN_EDGES.north, PAN_EDGES.east],
);
// What the user sees when the map first loads: the whole range plus the
// southern part of the island. Leaflet clamps this to the minimum zoom.
const INITIAL_FOCUS = L.latLngBounds(
    [INITIAL_FOCUS_EDGES.south, INITIAL_FOCUS_EDGES.west],
    [INITIAL_FOCUS_EDGES.north, INITIAL_FOCUS_EDGES.east],
);

const AREA_STYLES: Record<string, L.PathOptions> = {
    mountains: {
        color: "#4a3f35",
        weight: 2,
        fillColor: "#8b7d6b",
        fillOpacity: 0.95,
    },
    rainforest: {
        color: "#2a5a35",
        weight: 2,
        fillColor: "#3f7d4a",
        fillOpacity: 0.9,
    },
    forests: {
        color: "#285C3A",
        weight: 2,
        fillColor: "#367D46",
        fillOpacity: 0.55,
        opacity: 0.85,
    },
    drylands: {
        color: "#8f8a4e",
        weight: 2,
        fillColor: "#c4bd78", // dry olive scrub
        fillOpacity: 1,
    },
    desert: {
        color: "#b07a35",
        weight: 2,
        fillColor: "#e2b56a", // hot orange sand
        fillOpacity: 1,
    },
    meadow: {
        color: "#a3d27f",
        weight: 1,
        fillColor: "#a3d27f",
        fillOpacity: 1,
    },
    savanna: {
        color: "#c9c455",
        weight: 1,
        fillColor: "#c9c455",
        fillOpacity: 1,
    },
    steppe: {
        color: "#d6cb9c",
        weight: 1,
        fillColor: "#d6cb9c",
        fillOpacity: 1,
    },
    wetland: {
        color: "#5f9a82",
        weight: 1,
        fillColor: "#86b9a0",
        fillOpacity: 0.9,
        dashArray: "4 3",
    },
    lake: { color: "#3f7fa3", weight: 2, fillColor: "#6fb1d1", fillOpacity: 1 },
    snow: { color: "#c8d4de", weight: 1, fillColor: "#f5f8fb", fillOpacity: 1 },
    ice: { color: "#a9c8de", weight: 1, fillColor: "#dcedf8", fillOpacity: 1 },
    arctic: {
        color: "#cddccb",
        weight: 1,
        fillColor: "#cddccb",
        fillOpacity: 1,
    },
    valley: { stroke: false, fillColor: "#5f5446", fillOpacity: 0.8 },
    ash: { stroke: false, fillColor: "#6b625a", fillOpacity: 0.35 },
    volcano: {
        color: "#2f2723",
        weight: 2,
        fillColor: "#5a4a40",
        fillOpacity: 1,
    },
    lava: {
        color: "#b83a10",
        weight: 1,
        fillColor: "#e8631e",
        fillOpacity: 0.95,
    },
    crater: {
        color: "#3a1d12",
        weight: 2,
        fillColor: "#c93f12",
        fillOpacity: 1,
    },
    city: {
        color: "#6f5a3a",
        weight: 1.5,
        fillColor: "#d8c9a2",
        fillOpacity: 1,
    },
    causeway: { stroke: false, fillColor: "#8a6d46", fillOpacity: 1 },
    polar: {
        color: "#8fb0c4",
        weight: 1.5,
        fillColor: "#eef4f8",
        fillOpacity: 1,
    },
    rock: { stroke: false, fillColor: "#9b9388", fillOpacity: 0.9 },
    floe: {
        color: "#b6d3e4",
        weight: 1,
        fillColor: "#eaf4fa",
        fillOpacity: 0.92,
    },
    marsh: {
        color: "#5f8f6a",
        weight: 1,
        fillColor: "#7fa87c",
        fillOpacity: 0.9,
        dashArray: "5 3",
    },
    swamp: {
        color: "#3f6a4e",
        weight: 1,
        fillColor: "#4f7a5a",
        fillOpacity: 0.85,
    },
    channel: {
        color: "#3f7fa3",
        weight: 1,
        fillColor: "#6fb1d1",
        fillOpacity: 1,
    },
    hummock: {
        color: "#7f8f55",
        weight: 1.5,
        fillColor: "#a6b57a",
        fillOpacity: 1,
    },
    ruins: {
        color: "#4a4540",
        weight: 1,
        fillColor: "#8a8378",
        fillOpacity: 0.95,
    },
    labyrinth: {
        color: "#3a342d",
        weight: 1,
        fillColor: "#5e564c",
        fillOpacity: 1,
    },
};

const RIVER_STYLE: L.PolylineOptions = {
    color: "#4f95bd",
    weight: 3,
    lineCap: "round",
    lineJoin: "round",
};

function mixHex(a: string, b: string, t: number): string {
    const pa = a.match(/\w\w/g)!.map((h) => parseInt(h, 16));
    const pb = b.match(/\w\w/g)!.map((h) => parseInt(h, 16));
    const m = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
    return "#" + m.map((v) => v.toString(16).padStart(2, "0")).join("");
}

let flashLayer: L.LayerGroup | null = null;
let flashTimer = 0;

function showTarget(t: SearchTarget) {
    if (!map) return;
    flashLayer?.remove();
    window.clearTimeout(flashTimer);

    const polys = t.shapes.map((shape) =>
        L.polygon(
            shape.map((c) => toLeafletCoordinate(c, MAP_HEIGHT)),
            {
                pane: "highlight",
                color: "#ff4d6d",
                weight: 3,
                dashArray: "6 4",
                fillColor: "#ff4d6d",
                fillOpacity: 0.18,
                interactive: false,
            },
        ),
    );
    flashLayer = L.layerGroup(polys).addTo(map);
    map.flyToBounds(L.featureGroup(polys).getBounds(), {
        padding: [80, 80],
        maxZoom: 1.2,
        duration: 1,
    });
    flashTimer = window.setTimeout(() => flashLayer?.remove(), 6000);
}

function openTarget(t: SearchTarget) {
    selectedRoute.value = t.route;
    selectedLeg.value = t.legIndex;
}

const geographicFlats = [...deserts, ...plains];

const allRivers = [...rivers, ...islandRivers];

// Extra zoom-out beyond fitting the whole pan area. 0 = whole area just fits.
const EXTRA_ZOOM_OUT = 0.25;

const mapElement = ref<HTMLDivElement | null>(null);
let map: L.Map | null = null;
let resizeObserver: ResizeObserver | null = null;

const cursorCoordinates = ref<[number, number] | null>(null);

function updateCursorCoordinates(event: L.LeafletMouseEvent) {
    const [x, y] = fromLeafletCoordinate(
        [event.latlng.lat, event.latlng.lng],
        MAP_HEIGHT,
    );

    const coordinates: [number, number] = [Math.round(x), Math.round(y)];

    // Avoid reactive updates when the displayed coordinates haven't changed.
    if (
        cursorCoordinates.value?.[0] === coordinates[0] &&
        cursorCoordinates.value?.[1] === coordinates[1]
    ) {
        return;
    }

    cursorCoordinates.value = coordinates;
}

function fitCover(instance: L.Map) {
    instance.invalidateSize({ pan: false });
    // "inside": never show anything beyond PAN_BOUNDS.
    const wholeMapZoom = instance.getBoundsZoom(PAN_BOUNDS, true);
    instance.setMinZoom(wholeMapZoom - EXTRA_ZOOM_OUT);
}

onMounted(() => {
    const element = mapElement.value;
    if (!element) return;

    const instance = L.map(element, {
        crs: GeminosCRS,
        maxZoom: 3,
        minZoom: -3,
        zoomSnap: 0,
        zoomDelta: 0.5,
        wheelPxPerZoomLevel: 120,
        maxBounds: PAN_BOUNDS,
        maxBoundsViscosity: 1,
        attributionControl: false,
    });
    map = instance;

    if (import.meta.env.DEV) {
        distributionReport();
        Object.assign(window, { speciesAtlas }); // console.table(speciesAtlas())
    }

    instance.on("mousemove", updateCursorCoordinates);
    instance.getContainer().addEventListener("mouseleave", () => {
        cursorCoordinates.value = null;
    });

    const toLatLngs = (coords: [number, number][]) =>
        coords.map((c) => toLeafletCoordinate(c, MAP_HEIGHT));

    // ---------- Landmasses (default overlay pane, z-index 400) ----------
    L.featureGroup(
        landmasses.map((landmass) =>
            L.polygon(toLatLngs(landmass.coordinates), {
                color: "#334b42",
                weight: 2,
                fillColor: "#b8c99a",
                fillOpacity: 1,
            }).bindTooltip(landmass.name, { sticky: true }),
        ),
    ).addTo(instance);

    // ---------- Terrain panes, bottom to top ----------
    // Above the landmasses (400), below the area pane (410) and route pane (420).
    const TERRAIN_PANES = [
        "flats",
        "blends",
        "ground",
        "bands",
        "relief",
        "snow",
        "features",
        "water",
    ] as const;
    type TerrainPane = (typeof TERRAIN_PANES)[number];
    TERRAIN_PANES.forEach((name, i) => {
        instance.createPane(name).style.zIndex = String(401 + i);
    });

    instance.createPane("highlight").style.zIndex = "430"; // above routes (420), below markers (600)

    // ---------- Layer manager ----------
    const layers = createLayerManager(instance);

    // Which layer each terrain polygon belongs to, so area outlines can follow it.
    const terrainLayer = new Map<string, string>(); // terrain id -> layer id
    const track = (layerId: string, list: GeographicArea[]) => {
        list.forEach((a) => terrainLayer.set(a.id, layerId));
        return list;
    };

    // Builds a group without adding it. The layer manager decides whether it is on the map.
    const areaGroup = (
        areas: GeographicArea[],
        pane: TerrainPane,
        interactive = true,
    ) =>
        L.featureGroup(
            areas.map((area) => {
                const style = {
                    ...(AREA_STYLES[area.type] ?? AREA_STYLES.mountains),
                    pane,
                    interactive,
                };
                const poly = L.polygon(toLatLngs(area.coordinates), style);
                return interactive
                    ? poly.bindTooltip(area.name, { sticky: true })
                    : poly;
            }),
        );

    // ---------- Land ----------
    const blendGroup = L.featureGroup(
        blends.map((b) => {
            const color = mixHex(
                AREA_STYLES[b.from].fillColor as string,
                AREA_STYLES[b.to].fillColor as string,
                b.t,
            );
            return L.polygon(toLatLngs(b.coordinates), {
                pane: "blends",
                color,
                weight: 1,
                fillColor: color,
                fillOpacity: 1,
                interactive: false,
            });
        }),
    );
    layers.add(
        { id: "land.flats", label: "Deserts and plains", group: "Land" },
        L.layerGroup([
            areaGroup(track("land.flats", geographicFlats), "flats"),
            blendGroup,
        ]),
    );
    layers.add(
        { id: "land.bands", label: "Drylands and rainforest", group: "Land" },
        areaGroup(track("land.bands", [...drylands, ...rainforests]), "bands"),
    );
    layers.add(
        {
            id: "land.island",
            label: "Island forests, tundra and marsh",
            group: "Land",
        },
        areaGroup(
            track("land.island", [
                ...islandForests,
                ...islandArctic,
                ...marshAreas,
            ]),
            "ground",
        ),
    );
    layers.add(
        {
            id: "land.polar",
            label: "Polar islands and ice floes",
            group: "Land",
        },
        L.layerGroup([
            areaGroup(track("land.polar", polarIslands), "ground"),
            areaGroup(
                track("land.polar", [...polarRocks, ...iceFloes]),
                "ground",
                false,
            ),
        ]),
    );

    // ---------- Relief ----------
    layers.add(
        { id: "relief.mountains", label: "Mountains", group: "Relief" },
        L.layerGroup([
            areaGroup(track("relief.mountains", mountainRanges), "relief"),
            areaGroup(track("relief.mountains", islandMountains), "ground"),
        ]),
    );
    layers.add(
        { id: "relief.snow", label: "Snow and ice", group: "Relief" },
        L.layerGroup([
            areaGroup([...snowcaps, ...icecaps], "snow", false),
            areaGroup(islandSnow, "features"),
        ]),
    );
    layers.add(
        {
            id: "relief.features",
            label: "Valleys and volcano",
            group: "Relief",
        },
        areaGroup(
            track("relief.features", [...valleys, ...volcanoAreas]),
            "features",
        ),
    );

    // ---------- Water ----------
    layers.add(
        { id: "water.rivers", label: "Rivers", group: "Water" },
        L.featureGroup(
            allRivers.map((river) =>
                L.polyline(toLatLngs(river.coordinates), {
                    ...RIVER_STYLE,
                    pane: "water",
                    weight: river.weight ?? RIVER_STYLE.weight,
                }).bindTooltip(river.name, { sticky: true }),
            ),
        ),
    );
    layers.add(
        { id: "water.lakes", label: "Lakes", group: "Water" },
        areaGroup(track("water.lakes", [...lakes, ...islandLakes]), "water"),
    );
    layers.add(
        { id: "water.wetlands", label: "Wetlands", group: "Water" },
        areaGroup(track("water.wetlands", wetlands), "relief"),
    );
    layers.add(
        { id: "water.city", label: "Lake city (Cantara)", group: "Water" },
        areaGroup(track("water.city", cityAreas), "water"),
    );

    // ---------- Settlements, one layer per type ----------
    const bySize = (t: Settlement["type"]) =>
        settlements.filter((s) => s.type === t);
    const openSettlement = (s: Settlement) => {
        selectedSettlement.value = s;
    };
    layers.add(
        { id: "ui.cities", label: "Cities", group: "Settlements" },
        addSettlementLayer(instance, bySize("city"), openSettlement),
    );
    layers.add(
        { id: "ui.towns", label: "Towns", group: "Settlements" },
        addSettlementLayer(instance, bySize("town"), openSettlement),
    );
    layers.add(
        { id: "ui.villages", label: "Villages", group: "Settlements" },
        addSettlementLayer(instance, bySize("village"), openSettlement),
    );

    // ---------- Routes ----------
    layers.add(
        { id: "ui.routes", label: "Routes", group: "Routes" },
        addRouteLayer(instance, routes, (r, i) => {
            selectedRoute.value = r;
            selectedLeg.value = i;
        }),
    );

    // ---------- Areas (created after the terrain layers, so visibility can be tested) ----------
    // A land area is active when any terrain it covers is visible.
    // Areas with only hand-drawn shapes, or untracked terrain, are always active.
    const landActive = (a: Area) =>
        !a.terrain.length ||
        a.terrain.some((id) => {
            const layerId = terrainLayer.get(id);
            return !layerId || layers.isVisible(layerId);
        });

    const openArea = (a: Area) => {
        selectedRoute.value = areaAsRoute(a);
        selectedLeg.value = 0;
    };
    const landAreas = addAreaLayer(
        instance,
        areas.filter((a) => !a.sea),
        openArea,
        landActive,
    );
    const seaAreas = addAreaLayer(
        instance,
        areas.filter((a) => a.sea),
        openArea,
    );
    layers.add(
        { id: "ui.areas", label: "Land areas", group: "Areas" },
        landAreas.layer,
    );
    layers.add(
        { id: "ui.sea", label: "Sea areas", group: "Areas" },
        seaAreas.layer,
    );

    layers.mount();
    layers.onChange(landAreas.refresh);
    landAreas.refresh(); // saved state is already applied, so sync once

    // ---------- Controls ----------
    L.control
        .scale({
            metric: true,
            imperial: false,
            maxWidth: 160,
            position: "bottomleft",
        })
        .addTo(instance);
    addMeasureTool(instance);
    addCoordinateTool(instance);

    instance.setView(PAN_BOUNDS.getCenter(), 0, { animate: false });
    fitCover(instance);
    instance.fitBounds(INITIAL_FOCUS, { animate: false });

    resizeObserver = new ResizeObserver(() => map && fitCover(map));
    resizeObserver.observe(element);
});

onUnmounted(() => {
    resizeObserver?.disconnect();
    map?.remove();
    map = null;
});
</script>

<template>
    <div class="regional-map-root">
        <div ref="mapElement" class="regional-map"></div>

        <SettlementDialog
            :settlement="selectedSettlement"
            @close="selectedSettlement = null"
        />
        <RouteDialog
            :route="selectedRoute"
            :initial-leg="selectedLeg"
            @close="selectedRoute = null"
        />
        <PokemonSearch @show="showTarget" @open="openTarget" />
    </div>
</template>

<style scoped>
.regional-map {
    width: 100%;
    height: 100vh;
    height: 100dvh;
    background-color: #b8d9e8;
}

.map-container {
    position: relative;
}

.regional-map-root {
    position: relative;
}

.coordinate-placeholder {
    color: #71717a;
}

.settlement-marker-icon svg {
    display: block;
    width: 22px;
    height: 22px;
    fill: none !important;
    stroke: #51432f;
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
}

.settlement-marker-icon svg path {
    fill: none !important;
    stroke: #51432f;
}

.settlement-label {
    background: none;
    border: none;
    box-shadow: none;

    color: #3b3024;
    font-size: 12px;
    font-weight: 700;
    text-shadow:
        -1px -1px 0 #e8dfc9,
        1px -1px 0 #e8dfc9,
        -1px 1px 0 #e8dfc9,
        1px 1px 0 #e8dfc9;
}

.settlement-label::before {
    display: none;
}
</style>
