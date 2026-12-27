<script setup lang="ts">
import { computed, reactive, ref, watch } from "vue";
import type { Leg, Route } from "@map/types/routes";
import {
    buildTable,
    rollEncounter,
    type RollResult,
} from "@map/utility/encounter-roll";
import {
    encounterTags,
    type EncounterContext,
} from "@map/utility/route-encounters";
import { routesThrough } from "@map/data/routes";
import {
    BIOME_COLORS,
    DEFAULT_ROUTE_COLOR,
} from "@map/data/biomes/biome-colors";
import PokemonSprite from "@/map/components/PokemonSprite.vue";
import { traitsOf } from "@/map/data/pokedex/species-traits";
import type { Encounter } from "@/map/types/encounters";

// Dex order keeps each evolution line side by side. The roll ranges still follow the rarity order.
const tiles = computed(() =>
    [...table.value].sort(
        (a, b) =>
            traitsOf(a.encounter.pokemon).order -
            traitsOf(b.encounter.pokemon).order,
    ),
);
const rolled = computed(() => history[0]?.row?.encounter.pokemon ?? null);
const badges = (e: Encounter) =>
    [
        e.condition === "night" && "🌙",
        e.condition === "day" && "☀️",
        e.weather && "⚡",
        e.requires && "⛏",
    ]
        .filter(Boolean)
        .join("");

const props = defineProps<{ route: Route | null; initialLeg?: number }>();
const emit = defineEmits<{ close: [] }>();
const dialogEl = ref<HTMLDialogElement | null>(null);

const label = (s: string) => s.replace(/[-_]+/g, " ");
const colorOf = (l: Leg) =>
    BIOME_COLORS[l.zone.biomes[0]] ?? DEFAULT_ROUTE_COLOR;

const legIndex = ref(0);
const time = ref<"" | "day" | "night">("");
const storm = ref(false);
const history = reactive<RollResult[]>([]);
const copied = ref(false);

const leg = computed(() => props.route?.legs[legIndex.value] ?? null);
const ctx = computed<EncounterContext>(() => ({
    time: time.value || undefined,
    storm: storm.value,
}));
const table = computed(() =>
    leg.value ? buildTable(leg.value, ctx.value) : [],
);
const alsoCrossedBy = computed(() =>
    leg.value?.areaId && props.route
        ? routesThrough(leg.value.areaId).filter(
              (r) => r.id !== props.route!.id,
          )
        : [],
);

function resetRolls() {
    history.length = 0;
    copied.value = false;
}
watch(
    () => props.route,
    (r) => {
        legIndex.value = Math.min(
            props.initialLeg ?? 0,
            Math.max(0, (r?.legs.length ?? 1) - 1),
        );
        storm.value = false;
        resetRolls();
    },
);
watch(legIndex, () => {
    storm.value = false;
    resetRolls();
});

function roll() {
    if (!props.route || !leg.value) return;
    history.unshift(rollEncounter(props.route, leg.value, ctx.value));
    if (history.length > 8) history.pop();
    copied.value = false;
}
async function copyLatest() {
    if (!history[0]) return;
    try {
        await navigator.clipboard.writeText(history[0].text);
        copied.value = true;
    } catch {
        /* needs HTTPS or localhost */
    }
}

const size = computed(() => table.value[table.value.length - 1]?.to ?? 100);
const fmt = (n: number) => {
    const digits = String(size.value).length - 1;
    return n === size.value
        ? "0".repeat(digits)
        : String(n).padStart(digits, "0");
};
const range = (a: number, b: number) =>
    a === b ? fmt(a) : `${fmt(a)}–${fmt(b)}`;

watch(
    () => props.route,
    (r) => {
        const el = dialogEl.value;
        if (!el) return;
        if (r && !el.open) el.showModal();
        else if (!r && el.open) el.close();
    },
    { flush: "post" },
);
const onNativeClose = () => props.route && emit("close");
const onDialogClick = (e: MouseEvent) =>
    e.target === dialogEl.value && emit("close");
</script>

<template>
    <dialog
        ref="dialogEl"
        class="route-dialog"
        aria-labelledby="route-title"
        @close="onNativeClose"
        @click="onDialogClick"
    >
        <article v-if="route && leg" class="rd-body">
            <header class="rd-header">
                <div>
                    <template v-if="route.kind === 'area'">Area</template>
                    <template v-else
                        >Route<template v-if="route.number">
                            {{ route.number }}</template
                        ></template
                    >
                    <h2 id="route-title">{{ route.name }}</h2>
                </div>
                <button
                    type="button"
                    class="rd-close"
                    aria-label="Close"
                    @click="emit('close')"
                >
                    ×
                </button>
            </header>
            <p v-if="route.description" class="rd-desc">
                {{ route.description }}
            </p>

            <div
                v-if="route.legs.length > 1"
                class="rd-legs"
                role="tablist"
                aria-label="Route sections"
            >
                <button
                    v-for="(l, i) in route.legs"
                    :key="i"
                    type="button"
                    role="tab"
                    class="rd-leg"
                    :class="{ 'is-active': i === legIndex }"
                    :aria-selected="i === legIndex"
                    @click="legIndex = i"
                >
                    <span
                        class="rd-dot"
                        :style="{ background: colorOf(l) }"
                    ></span
                    >{{ i + 1 }}. {{ l.name }}
                </button>
            </div>

            <p v-if="leg.levelRange" class="rd-level">
                Levels {{ leg.levelRange[0] }}–{{ leg.levelRange[1] }}
            </p>
            <p v-if="leg.areaId" class="rd-area">
                <template v-if="route.kind === 'area'">
                    <template v-if="alsoCrossedBy.length"
                        >Crossed by
                        {{
                            alsoCrossedBy.map((r) => r.name).join(", ")
                        }}</template
                    >
                    <template v-else>No routes cross this area yet</template>
                </template>
                <template v-else>
                    Part of {{ leg.zone.name
                    }}<template v-if="alsoCrossedBy.length">
                        · also crossed by
                        {{
                            alsoCrossedBy.map((r) => r.name).join(", ")
                        }}</template
                    >
                </template>
            </p>

            <h3>Biomes</h3>
            <ul class="rd-chips">
                <li v-for="b in leg.zone.biomes" :key="b">{{ label(b) }}</li>
                <li v-for="w in leg.zone.weather" :key="w" class="rd-weather">
                    ⚡ {{ label(w) }}s
                </li>
            </ul>

            <h3>Encounter roll</h3>
            <div class="rd-roller">
                <label
                    >Time
                    <select v-model="time">
                        <option value="">Any</option>
                        <option value="day">Day</option>
                        <option value="night">Night</option>
                    </select>
                </label>
                <label v-if="leg.zone.weather?.length" class="rd-check"
                    ><input v-model="storm" type="checkbox" /> Storm
                    active</label
                >
                <button type="button" class="rd-roll" @click="roll">
                    Roll d{{ size }}
                </button>
                <button
                    type="button"
                    :disabled="!history.length"
                    @click="copyLatest"
                >
                    {{ copied ? "Copied" : "Copy result" }}
                </button>
            </div>
            <p
                v-if="route.encounterChance && route.encounterChance < 100"
                class="rd-muted"
            >
                Arriving triggers an encounter on d100 ≤
                {{ route.encounterChance }}.
            </p>
            <div v-if="history[0]" class="rd-result">
                <PokemonSprite
                    v-if="history[0].row"
                    :name="history[0].row.encounter.pokemon"
                    :size="96"
                />
                <p>{{ history[0].text }}</p>
            </div>
            <ol v-if="history.length > 1" class="rd-history">
                <li v-for="(h, i) in history.slice(1)" :key="i">
                    {{ h.text }}
                </li>
            </ol>

            <h3>
                Encounters <span class="rd-count">{{ tiles.length }}</span>
            </h3>
            <p v-if="!tiles.length" class="rd-muted">
                No encounters listed for this section yet.
            </p>
            <div v-else class="rd-tiles-wrap">
                <ul class="rd-tiles">
                    <li
                        v-for="r in tiles"
                        :key="r.encounter.pokemon + r.from"
                        class="rd-tile"
                        :class="[
                            `is-${r.encounter.rarity}`,
                            { 'is-rolled': r.encounter.pokemon === rolled },
                        ]"
                        :title="
                            [
                                r.encounter.pokemon,
                                r.encounter.rarity,
                                ...encounterTags(r.encounter),
                                'from ' +
                                    r.encounter.fromBiomes
                                        .map(label)
                                        .join(', '),
                            ].join(' · ')
                        "
                    >
                        <PokemonSprite :name="r.encounter.pokemon" :size="56" />
                        <span class="rd-tname">{{ r.encounter.pokemon }}</span>
                        <span class="rd-trange">{{ range(r.from, r.to) }}</span>
                        <span v-if="badges(r.encounter)" class="rd-badges">{{
                            badges(r.encounter)
                        }}</span>
                    </li>
                </ul>
            </div>
        </article>
    </dialog>
</template>

<style scoped>
.route-dialog {
    width: min(540px, calc(100vw - 32px));
    max-height: min(82dvh, 740px);
    padding: 0;
    border: 1px solid #6f5a3a;
    border-radius: 10px;
    background: #f6ecd4;
    color: #2c2118;
    box-shadow: 0 12px 40px rgba(0, 0, 0, 0.45);
    font:
        15px/1.5 Georgia,
        serif;
}
.route-dialog::backdrop {
    background: rgba(20, 14, 8, 0.55);
}
.rd-body {
    padding: 20px 22px 22px;
}
.rd-header {
    display: flex;
    justify-content: space-between;
    gap: 12px;
}
.rd-kicker {
    margin: 0;
    font-size: 12px;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: #7a6244;
}
h2 {
    margin: 0;
    font-size: 26px;
    line-height: 1.15;
}
.rd-close {
    width: 32px;
    height: 32px;
    border: none;
    border-radius: 6px;
    background: transparent;
    font-size: 24px;
    cursor: pointer;
}
.rd-close:hover {
    background: rgba(0, 0, 0, 0.08);
}
.rd-desc {
    margin: 10px 0 0;
}
.rd-level,
.rd-area {
    margin: 4px 0 0;
    color: #7a6244;
    font-style: italic;
}
h3 {
    margin: 16px 0 6px;
    font-size: 12px;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: #7a6244;
}
ul {
    margin: 0;
    padding: 0;
    list-style: none;
}

.rd-legs {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    margin-top: 12px;
    border-bottom: 1px solid rgba(111, 90, 58, 0.35);
}
.rd-leg {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 6px 10px;
    margin-bottom: -1px;
    border: 1px solid transparent;
    border-bottom: none;
    border-radius: 6px 6px 0 0;
    background: transparent;
    color: #5a472f;
    font:
        600 13px/1.2 Georgia,
        serif;
    cursor: pointer;
}
.rd-leg:hover {
    background: rgba(111, 90, 58, 0.1);
}
.rd-leg.is-active {
    background: #f6ecd4;
    border-color: rgba(111, 90, 58, 0.35);
    color: #2c2118;
}
.rd-dot {
    width: 9px;
    height: 9px;
    border-radius: 50%;
}

.rd-chips {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
}
.rd-chips li {
    padding: 2px 10px;
    border: 1px solid #b9a67f;
    border-radius: 999px;
    background: #ede0bd;
    font-size: 13px;
    text-transform: capitalize;
}
.rd-chips .rd-weather {
    background: #f7e7a6;
    border-color: #d6b73a;
}

.rd-roller {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    font-size: 13px;
}
.rd-roller button,
.rd-roller select {
    padding: 5px 12px;
    font: inherit;
    font-size: 13px;
    cursor: pointer;
}
.rd-check {
    display: inline-flex;
    align-items: center;
    gap: 4px;
}
.rd-roll {
    background: #7a3b12;
    color: #f6ecd4;
    border: 1px solid #5a2a0c;
    border-radius: 6px;
    font-weight: 700;
}
.rd-roller button:disabled {
    opacity: 0.4;
    cursor: default;
}
.rd-muted {
    margin: 4px 0 0;
    color: #7a6244;
    font-style: italic;
}
.rd-count {
    margin-left: 6px;
    padding: 0 7px;
    border-radius: 999px;
    background: rgba(111, 90, 58, 0.18);
    font-size: 11px;
    letter-spacing: 0;
}
.rd-result {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-top: 10px;
    padding: 8px 10px;
    border-radius: 8px;
    background: #ede0bd;
}
.rd-result p {
    margin: 0;
    font-weight: 700;
}
.rd-tiles-wrap {
    max-height: 340px;
    overflow-y: auto;
    padding: 2px;
}
.rd-tiles {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(88px, 1fr));
    gap: 6px;
}
.rd-tile {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 4px 2px 5px;
    border: 2px solid #cdbd98;
    border-radius: 8px;
    background: #fbf5e4;
    text-align: center;
}
.rd-tile.is-uncommon {
    border-color: #7fae6b;
}
.rd-tile.is-rare {
    border-color: #d6a63a;
    background: #fff6d6;
}
.rd-tile.is-rolled {
    outline: 3px solid #7a3b12;
    outline-offset: 1px;
}
.rd-tname {
    font-size: 12px;
    line-height: 1.15;
}
.rd-trange {
    margin-top: 2px;
    font:
        11px ui-monospace,
        monospace;
    color: #7a3b12;
}
.rd-badges {
    position: absolute;
    top: 2px;
    right: 3px;
    font-size: 11px;
}
</style>
