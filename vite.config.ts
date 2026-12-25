import { fileURLToPath, URL } from "node:url";

import AutoImport from "unplugin-auto-import/vite";
import Components from "unplugin-vue-components/vite";
import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vite";

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    vue(),

    AutoImport({
      imports: ["vue"],
      dts: "src/auto-imports.d.ts",
    }),

    Components({
      dirs: ["src/components", "src/map"],
      extensions: ["vue"],
      deep: true,
      dts: "src/components.d.ts",
    }),
  ],

  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      "@map": fileURLToPath(new URL("./src/map", import.meta.url)),
      "@data": fileURLToPath(new URL("./src/data", import.meta.url)),
    },
  },
});
