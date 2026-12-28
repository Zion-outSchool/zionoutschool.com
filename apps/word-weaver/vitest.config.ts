import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
export default defineConfig({
  plugins: [react()],
  test: {
    include: ["tests/platform/**/*.test.{ts,tsx}"],
    environment: "jsdom",
    setupFiles: ["./tests/platform/setup.ts"],
    restoreMocks: true,
    clearMocks: true,
  },
});
