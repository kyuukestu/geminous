<script setup lang="ts">
import { computed, nextTick, ref, watch } from "vue";
import type { Settlement } from "@map/types/settlement.ts";
import { settlementIconSvg } from "@map/utility/settlement-icons";

const props = defineProps<{ settlement: Settlement | null }>();
const emit = defineEmits<{ close: [] }>();

const dialogEl = ref<HTMLDialogElement | null>(null);

const TYPE_LABEL = { city: "City", town: "Town", village: "Village" } as const;
const typeLabel = computed(() =>
    props.settlement ? TYPE_LABEL[props.settlement.type] : "",
);
const iconSvg = computed(() =>
    props.settlement ? settlementIconSvg(props.settlement.type) : "",
);

// "rainforest", "ice-floe" or "ice_floe" all read nicely. If biomes.ts has a label
// map, use that here instead.
const biomeLabel = (id: string) => id.replace(/[-_]+/g, " ");

// ---------- Tabs ----------
type TabId = "locations" | "events";

const tabs = computed(() => {
    const s = props.settlement;
    if (!s) return [];
    const all: { id: TabId; label: string; count: number }[] = [
        {
            id: "locations",
            label: "Locations",
            count: s.notableLocations.length,
        },
        { id: "events", label: "Events", count: s.notableEvents.length },
    ];
    return all.filter((t) => t.count > 0); // an empty tab is never shown
});

const activeTab = ref<TabId>("locations");

const activeItems = computed(() => {
    const s = props.settlement;
    if (!s) return [];
    return activeTab.value === "events" ? s.notableEvents : s.notableLocations;
});

// A new settlement starts on its first tab that has content.
watch(
    () => props.settlement,
    () => {
        activeTab.value = tabs.value[0]?.id ?? "locations";
    },
);

async function onTabKey(e: KeyboardEvent) {
    const ids = tabs.value.map((t) => t.id);
    const i = ids.indexOf(activeTab.value);
    let next = i;
    if (e.key === "ArrowRight") next = (i + 1) % ids.length;
    else if (e.key === "ArrowLeft") next = (i - 1 + ids.length) % ids.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = ids.length - 1;
    else return;
    e.preventDefault();
    activeTab.value = ids[next];
    await nextTick();
    document.getElementById(`sd-tab-${ids[next]}`)?.focus();
}

// ---------- Native <dialog> ----------
watch(
    () => props.settlement,
    (s) => {
        const el = dialogEl.value;
        if (!el) return;
        if (s && !el.open) el.showModal();
        else if (!s && el.open) el.close();
    },
    { flush: "post" },
);

// Esc closes the dialog natively; tell the parent so it clears the selection.
function onNativeClose() {
    if (props.settlement) emit("close");
}

// With zero padding on the <dialog>, a click that targets it directly is a backdrop click.
function onDialogClick(e: MouseEvent) {
    if (e.target === dialogEl.value) emit("close");
}
</script>

<template>
    <dialog
        ref="dialogEl"
        class="settlement-dialog"
        aria-labelledby="settlement-dialog-title"
        @close="onNativeClose"
        @click="onDialogClick"
    >
        <article v-if="settlement" class="sd-body">
            <header class="sd-header">
                <span class="sd-icon" v-html="iconSvg"></span>
                <div class="sd-heading">
                    <p class="sd-type">{{ typeLabel }}</p>
                    <h2 id="settlement-dialog-title">{{ settlement.name }}</h2>
                </div>
                <button
                    type="button"
                    class="sd-close"
                    aria-label="Close"
                    @click="emit('close')"
                >
                    ×
                </button>
            </header>

            <p class="sd-flavor">{{ settlement.flavorText }}</p>

            <section v-if="settlement.biomes.length" class="sd-section">
                <h3>Surroundings</h3>
                <ul class="sd-chips">
                    <li v-for="biome in settlement.biomes" :key="biome">
                        {{ biomeLabel(biome) }}
                    </li>
                </ul>
            </section>

            <section v-if="tabs.length" class="sd-section">
                <div
                    role="tablist"
                    aria-label="Settlement details"
                    class="sd-tablist"
                    @keydown="onTabKey"
                >
                    <button
                        v-for="t in tabs"
                        :id="`sd-tab-${t.id}`"
                        :key="t.id"
                        type="button"
                        role="tab"
                        class="sd-tab"
                        :class="{ 'is-active': t.id === activeTab }"
                        :aria-selected="t.id === activeTab"
                        :aria-controls="`sd-panel-${activeTab}`"
                        :tabindex="t.id === activeTab ? 0 : -1"
                        @click="activeTab = t.id"
                    >
                        {{ t.label }}<span class="sd-count">{{ t.count }}</span>
                    </button>
                </div>

                <div
                    :id="`sd-panel-${activeTab}`"
                    role="tabpanel"
                    :aria-labelledby="`sd-tab-${activeTab}`"
                    class="sd-panel"
                >
                    <ul class="sd-entries" :class="`sd-entries--${activeTab}`">
                        <li v-for="item in activeItems" :key="item.id">
                            <strong>{{ item.name }}</strong>
                            <span v-if="item.description">{{
                                item.description
                            }}</span>
                        </li>
                    </ul>
                </div>
            </section>

            <section class="sd-section">
                <h3>Learn more</h3>
                <ul v-if="settlement.links?.length" class="sd-links">
                    <li v-for="link in settlement.links" :key="link.href">
                        <a :href="link.href">{{ link.label }}</a>
                    </li>
                </ul>
                <p v-else class="sd-muted">
                    Detailed pages for this settlement will be linked here.
                </p>
            </section>
        </article>
    </dialog>
</template>

<style scoped>
.settlement-dialog {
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
.settlement-dialog::backdrop {
    background: rgba(20, 14, 8, 0.55);
}

.sd-body {
    padding: 20px 22px 22px;
}

.sd-header {
    display: flex;
    align-items: center;
    gap: 14px;
    margin-bottom: 12px;
}
.sd-icon {
    flex: none;
    width: 46px;
    height: 46px;
}
.sd-heading {
    flex: 1;
    min-width: 0;
}
.sd-type {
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
.sd-close {
    align-self: flex-start;
    width: 32px;
    height: 32px;
    border: none;
    border-radius: 6px;
    background: transparent;
    color: inherit;
    font-size: 24px;
    line-height: 1;
    cursor: pointer;
}
.sd-close:hover {
    background: rgba(0, 0, 0, 0.08);
}

.sd-flavor {
    margin: 0 0 4px;
}
.sd-section {
    margin-top: 16px;
}

h3 {
    margin: 0 0 6px;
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

.sd-chips {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
}
.sd-chips li {
    padding: 2px 10px;
    border: 1px solid #b9a67f;
    border-radius: 999px;
    background: #ede0bd;
    font-size: 13px;
    text-transform: capitalize;
}

/* ---------- Tabs ---------- */
.sd-tablist {
    display: flex;
    gap: 4px;
    border-bottom: 1px solid rgba(111, 90, 58, 0.35);
}
.sd-tab {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 6px 12px;
    margin-bottom: -1px;
    border: 1px solid transparent;
    border-bottom: none;
    border-radius: 6px 6px 0 0;
    background: transparent;
    color: #5a472f;
    font:
        600 13px/1.2 Georgia,
        serif;
    letter-spacing: 0.04em;
    cursor: pointer;
}
.sd-tab:hover {
    background: rgba(111, 90, 58, 0.1);
}
.sd-tab:focus-visible {
    outline: 2px solid #7a3b12;
    outline-offset: -2px;
}
.sd-tab.is-active {
    background: #f6ecd4;
    border-color: rgba(111, 90, 58, 0.35);
    color: #2c2118;
}
.sd-count {
    min-width: 18px;
    padding: 0 5px;
    border-radius: 999px;
    background: rgba(111, 90, 58, 0.18);
    font-size: 11px;
    text-align: center;
}

.sd-panel {
    padding-top: 8px;
}

.sd-entries li {
    position: relative;
    padding: 7px 0 7px 22px;
    border-top: 1px solid rgba(111, 90, 58, 0.22);
}
.sd-entries li:first-child {
    border-top: none;
}
.sd-entries strong {
    display: block;
}
.sd-entries span {
    font-size: 14px;
    color: #4a3a28;
}

/* Locations get a round pin; events get a diamond. */
.sd-entries li::before {
    content: "";
    position: absolute;
    left: 4px;
    top: 14px;
    width: 8px;
    height: 8px;
    background: #7a3b12;
}
.sd-entries--locations li::before {
    border-radius: 50%;
}
.sd-entries--events li::before {
    transform: rotate(45deg);
    background: #b8860b;
}

.sd-links li {
    padding: 2px 0;
}
.sd-links a {
    color: #7a3b12;
}
.sd-muted {
    margin: 0;
    color: #7a6244;
    font-style: italic;
}
</style>
