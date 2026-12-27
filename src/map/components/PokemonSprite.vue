<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { spriteUrl } from "@map/utility/sprites";

const props = withDefaults(defineProps<{ name: string; size?: number }>(), {
    size: 56,
});
const failed = ref(false);
const src = computed(() => spriteUrl(props.name));
watch(src, () => (failed.value = false));
</script>

<template>
    <img
        v-if="src && !failed"
        class="sprite"
        :src="src"
        :alt="name"
        :width="size"
        :height="size"
        loading="lazy"
        decoding="async"
        @error="failed = true"
    />
    <span
        v-else
        class="sprite sprite--missing"
        :style="{ width: size + 'px', height: size + 'px' }"
        :title="name"
        aria-hidden="true"
        >?</span
    >
</template>

<style scoped>
.sprite {
    display: inline-block;
    flex: none;
    object-fit: contain;
}
.sprite--missing {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border: 1px dashed #b9a67f;
    border-radius: 50%;
    color: #b9a67f;
    font:
        700 18px Georgia,
        serif;
}
</style>
