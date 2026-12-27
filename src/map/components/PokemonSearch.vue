<script setup lang="ts">
import { computed, ref } from "vue";
import PokemonSprite from "./PokemonSprite.vue";
import {
    locate,
    suggest,
    type Hit,
    type SearchEntry,
    type SearchTarget,
} from "../utility/pokemon-search";

// Set to false if players shouldn't see the exact odds.
const SHOW_ODDS = true;

const emit = defineEmits<{
    show: [t: SearchTarget];
    open: [t: SearchTarget];
}>();

const query = ref("");
const focused = ref(false);
const active = ref(0);
const chosen = ref<SearchEntry | null>(null);

const suggestions = computed(() => (chosen.value ? [] : suggest(query.value)));
const result = computed(() => (chosen.value ? locate(chosen.value.key) : null));
const total = computed(() =>
    result.value ? result.value.areas.length + result.value.routes.length : 0,
);
const listOpen = computed(() => focused.value && suggestions.value.length > 0);

function choose(e: SearchEntry) {
    chosen.value = e;
    query.value = e.name;
    active.value = 0;
}
function onInput() {
    chosen.value = null;
    active.value = 0;
}
function clear() {
    query.value = "";
    chosen.value = null;
}
function onKey(ev: KeyboardEvent) {
    const n = suggestions.value.length;
    if (ev.key === "ArrowDown" && n) {
        ev.preventDefault();
        active.value = (active.value + 1) % n;
    } else if (ev.key === "ArrowUp" && n) {
        ev.preventDefault();
        active.value = (active.value - 1 + n) % n;
    } else if (ev.key === "Enter" && n) {
        ev.preventDefault();
        choose(suggestions.value[active.value]);
    } else if (ev.key === "Escape") {
        focused.value = false;
        (ev.target as HTMLElement).blur();
    }
}

const chance = (h: Hit) =>
    (h.chance < 10 ? h.chance.toFixed(1) : Math.round(h.chance)) + "%";
</script>

<template>
    <div class="ps" @keydown.stop>
        <div class="ps-box">
            <span class="ps-icon" aria-hidden="true">🔍</span>
            <input
                v-model="query"
                class="ps-input"
                type="text"
                placeholder="Find a Pokémon…"
                autocomplete="off"
                role="combobox"
                :aria-expanded="listOpen"
                aria-controls="ps-list"
                @input="onInput"
                @focus="focused = true"
                @blur="focused = false"
                @keydown="onKey"
            />
            <button
                v-if="query"
                type="button"
                class="ps-clear"
                aria-label="Clear search"
                @click="clear"
            >
                ×
            </button>
        </div>

        <ul v-if="listOpen" id="ps-list" class="ps-suggest" role="listbox">
            <li
                v-for="(s, i) in suggestions"
                :key="s.key"
                role="option"
                :aria-selected="i === active"
                :class="{ 'is-active': i === active }"
                @mousedown.prevent="choose(s)"
                @mousemove="active = i"
            >
                <PokemonSprite :name="s.name" :size="32" />
                <span class="ps-name">{{ s.name }}</span>
                <span v-if="!s.placed" class="ps-note">not in the wild</span>
            </li>
        </ul>

        <section v-if="chosen && result" class="ps-results" aria-live="polite">
            <header class="ps-head">
                <PokemonSprite :name="chosen.name" :size="56" />
                <div>
                    <strong>{{ chosen.name }}</strong>
                    <p v-if="total">
                        Found in {{ result.areas.length }} area{{
                            result.areas.length === 1 ? "" : "s"
                        }}
                        and {{ result.routes.length }} route{{
                            result.routes.length === 1 ? "" : "s"
                        }}
                    </p>
                    <p v-else>Not found in the wild yet.</p>
                </div>
            </header>

            <template
                v-for="group in [
                    { label: 'Areas', hits: result.areas },
                    { label: 'Routes', hits: result.routes },
                ]"
                :key="group.label"
            >
                <template v-if="group.hits.length">
                    <h4>{{ group.label }}</h4>
                    <ul class="ps-hits">
                        <li v-for="(h, i) in group.hits" :key="group.label + i">
                            <button
                                type="button"
                                class="ps-hit"
                                :class="`is-${h.rarity}`"
                                @click="emit('show', h.target)"
                            >
                                <span class="ps-title">{{ h.title }}</span>
                                <span v-if="h.subtitle" class="ps-sub">{{
                                    h.subtitle
                                }}</span>
                                <span class="ps-meta">
                                    {{ h.rarity
                                    }}<template v-if="SHOW_ODDS">
                                        · {{ chance(h) }}</template
                                    >
                                    <template v-if="h.tags.length">
                                        · {{ h.tags.join(" · ") }}</template
                                    >
                                </span>
                            </button>
                            <button
                                type="button"
                                class="ps-open"
                                @click="emit('open', h.target)"
                            >
                                Details
                            </button>
                        </li>
                    </ul>
                </template>
            </template>
        </section>
    </div>
</template>

<style scoped>
.ps {
    position: absolute;
    top: 12px;
    left: 50%;
    transform: translateX(-50%);
    z-index: 1000;
    width: min(380px, calc(100vw - 150px));
    font:
        14px/1.4 system-ui,
        sans-serif;
    color: #222;
}
.ps-box {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 0 8px;
    background: #fff;
    border: 2px solid rgba(0, 0, 0, 0.25);
    border-radius: 8px;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.25);
}
.ps-input {
    flex: 1;
    min-width: 0;
    padding: 8px 2px;
    border: none;
    outline: none;
    background: transparent;
    font: inherit;
}
.ps-box:focus-within {
    border-color: #7a3b12;
}
.ps-clear {
    border: none;
    background: transparent;
    font-size: 20px;
    line-height: 1;
    cursor: pointer;
    color: #666;
}

.ps-suggest,
.ps-results {
    margin: 4px 0 0;
    padding: 0;
    background: #fff;
    border-radius: 8px;
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.3);
}
.ps-suggest {
    list-style: none;
    overflow: hidden;
}
.ps-suggest li {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 2px 10px;
    cursor: pointer;
}
.ps-suggest li.is-active {
    background: #f3e7c8;
}
.ps-name {
    flex: 1;
}
.ps-note {
    font-size: 11px;
    color: #888;
}

.ps-results {
    max-height: min(60dvh, 480px);
    overflow-y: auto;
    padding: 8px 10px 10px;
}
.ps-head {
    display: flex;
    align-items: center;
    gap: 10px;
}
.ps-head p {
    margin: 0;
    color: #666;
    font-size: 13px;
}
h4 {
    margin: 10px 0 4px;
    font-size: 11px;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: #7a6244;
}
.ps-hits {
    margin: 0;
    padding: 0;
    list-style: none;
    display: grid;
    gap: 4px;
}
.ps-hits li {
    display: flex;
    gap: 4px;
}
.ps-hit {
    flex: 1;
    display: grid;
    text-align: left;
    padding: 5px 8px;
    border: 1px solid #ddd;
    border-left-width: 4px;
    border-radius: 6px;
    background: #fafafa;
    font: inherit;
    cursor: pointer;
}
.ps-hit:hover {
    background: #fff6d9;
}
.ps-hit.is-common {
    border-left-color: #cdbd98;
}
.ps-hit.is-uncommon {
    border-left-color: #7fae6b;
}
.ps-hit.is-rare {
    border-left-color: #d6a63a;
}
.ps-title {
    font-weight: 600;
}
.ps-sub {
    font-size: 12px;
    color: #666;
}
.ps-meta {
    font-size: 12px;
    color: #7a3b12;
    text-transform: capitalize;
}
.ps-open {
    align-self: stretch;
    padding: 0 8px;
    border: 1px solid #ccc;
    border-radius: 6px;
    background: #fff;
    font: inherit;
    font-size: 12px;
    cursor: pointer;
}
.ps-open:hover {
    background: #f3e7c8;
}
</style>
