import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// vite-plugin-pwa est branché par le sous-projet 3 (service worker) et le 6 (manifeste).
export default defineConfig({
  plugins: [react()],
  test: { include: ["src/**/*.test.{ts,tsx}", "scripts/**/*.test.ts"] },
});
