<script setup lang="ts">
import { computed, ref, watch } from "vue";
import type { Route } from "@map/types/routes.ts";
import { routeEncounters } from "@map/utility/route-encounters.ts";
import { reactive } from "vue";
import {
    availableMethods,
    buildTable,
    rollEncounter,
    type RollResult,
} from "@map/utility/encounter-roll";
import type { EncounterMethod } from "@map/types/encounters";

const method = ref<EncounterMethod>("grass");
const methods = computed(() =>
    props.route ? availableMethods(props.route) : [],
);
const table = computed(() =>
    props.route ? buildTable(props.route, method.value) : [],
);
const history = reactive<RollResult[]>([]);
const copied = ref(false);

const props = defineProps<{ route: Route | null }>();
const emit = defineEmits<{ close: [] }>();
const dialogEl = ref<HTMLDialogElement | null>(null);

const label = (s: string) => s.replace(/[-_]+/g, " ");
const encounters = computed(() =>
    props.route ? routeEncounters(props.route) : [],
);
const grouped = computed(() =>
    (["common", "uncommon", "rare"] as const)
        .map((rarity) => ({
            rarity,
            items: encounters.value.filter((e) => e.rarity === rarity),
        }))
        .filter((g) => g.items.length),
);

// Reset when a different route opens.
watch(
    () => props.route,
    (r) => {
        history.length = 0;
        method.value = (r && availableMethods(r)[0]) || "grass";
    },
);

function roll() {
    if (!props.route) return;
    history.unshift(rollEncounter(props.route, method.value));
    if (history.length > 8) history.pop();
    copied.value = false;
}

async function copyLatest() {
    if (!history[0]) return;
    try {
        await navigator.clipboard.writeText(history[0].text);
        copied.value = true;
    } catch {
        /* clipboard unavailable (needs HTTPS or localhost) */
    }
}

const pad = (n: number) => String(n).padStart(2, "0");
const range = (a: number, b: number) =>
    a === b ? pad(a) : `${pad(a)}–${b === 100 ? "00" : pad(b)}`;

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
        <article v-if="route" class="rd-body">
            <header class="rd-header">
                <div>
                    <p class="rd-kicker">
                        Route<template v-if="route.number">
                            {{ route.number }}</template
                        >
                    </p>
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
            <p v-if="route.levelRange" class="rd-level">
                Levels {{ route.levelRange[0] }}–{{ route.levelRange[1] }}
            </p>

            <h3>Biomes</h3>
            <ul class="rd-chips">
                <li v-for="b in route.biomes" :key="b">{{ label(b) }}</li>
            </ul>

            <h3>Encounter roll</h3>
            <div class="rd-roller">
                <label v-if="methods.length > 1">
                    Method
                    <select v-model="method">
                        <option v-for="m in methods" :key="m" :value="m">
                            {{ label(m) }}
                        </option>
                    </select>
                </label>
                <button type="button" class="rd-roll" @click="roll">
                    Roll d100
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

            <ol v-if="history.length" class="rd-history">
                <li
                    v-for="(h, i) in history"
                    :key="i"
                    :class="{ latest: i === 0 }"
                >
                    {{ h.text }}
                </li>
            </ol>

            <h3>Table ({{ label(method) }})</h3>
            <p v-if="!table.length" class="rd-muted">
                No encounters listed for these biomes yet.
            </p>
            <table v-else class="rd-table">
                <tr v-for="r in table" :key="r.encounter.pokemon + r.from">
                    <td class="rd-range">{{ range(r.from, r.to) }}</td>
                    <td>
                        <strong>{{ r.encounter.pokemon }}</strong>
                        <span class="rd-meta"
                            >{{ r.encounter.rarity
                            }}<template v-if="r.encounter.note">
                                · {{ r.encounter.note }}</template
                            >
                            · from
                            {{
                                r.encounter.fromBiomes.map(label).join(", ")
                            }}</span
                        >
                    </td>
                </tr>
            </table>
            <p v-if="!grouped.length" class="rd-muted">
                No encounters listed for these biomes yet.
            </p>
            <section v-for="g in grouped" :key="g.rarity" class="rd-group">
                <h4>{{ g.rarity }}</h4>
                <ul>
                    <li
                        v-for="e in g.items"
                        :key="e.pokemon + (e.method ?? '')"
                    >
                        <strong>{{ e.pokemon }}</strong>
                        <span class="rd-meta">
                            {{ label(e.method ?? "grass")
                            }}<template v-if="e.note"> · {{ e.note }}</template>
                            · from {{ e.fromBiomes.map(label).join(", ") }}
                        </span>
                    </li>
                </ul>
            </section>
        </article>
    </dialog>
</template>

<style scoped>
.route-dialog {
    width: min(520px, calc(100vw - 32px));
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
.rd-level {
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
h4 {
    margin: 10px 0 2px;
    font-size: 12px;
    text-transform: capitalize;
    color: #5a472f;
}
ul {
    margin: 0;
    padding: 0;
    list-style: none;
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
.rd-group li {
    padding: 4px 0;
    border-top: 1px solid rgba(111, 90, 58, 0.2);
}
.rd-group li:first-child {
    border-top: none;
}
.rd-meta {
    display: block;
    font-size: 13px;
    color: #4a3a28;
    text-transform: capitalize;
}
.rd-muted {
    margin: 0;
    color: #7a6244;
    font-style: italic;
}

.rd-roller {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
}
.rd-roller button,
.rd-roller select {
    padding: 5px 12px;
    font: inherit;
    font-size: 13px;
    cursor: pointer;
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
.rd-history {
    margin: 10px 0 0;
    padding: 0 0 0 20px;
    font-size: 13px;
    color: #4a3a28;
}
.rd-history li {
    padding: 2px 0;
}
.rd-history .latest {
    font-size: 15px;
    font-weight: 700;
    color: #2c2118;
}
.rd-table {
    width: 100%;
    border-collapse: collapse;
}
.rd-table td {
    padding: 4px 0;
    border-top: 1px solid rgba(111, 90, 58, 0.2);
    vertical-align: top;
}
.rd-range {
    width: 64px;
    font-family: ui-monospace, monospace;
    font-size: 13px;
    color: #7a3b12;
}
</style>
