import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vitest/config";

// Kept apart from vite.config.ts because vitest bundles a newer Vite than the app build uses.
export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      "@": "/src",
    },
  },
  test: {
    include: ["src/**/*.test.ts"],
  },
});
