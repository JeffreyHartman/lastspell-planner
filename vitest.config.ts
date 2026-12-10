import { defineConfig } from "vitest/config";

// Kept apart from vite.config.ts because vitest bundles a newer Vite than the app build uses.
export default defineConfig({
  resolve: {
    alias: {
      "@": "/src",
    },
  },
  test: {
    include: ["src/**/*.test.ts"],
  },
});
