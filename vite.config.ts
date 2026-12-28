import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import { defineConfig } from "vitest/config";
import { manifest } from "./src/install/manifest.ts";

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      // La mise à jour attend l'accord de l'utilisateur (voir docs/architecture.md).
      registerType: "prompt",
      injectRegister: false,
      manifest,
      workbox: {
        // Interface seulement : les MP3 sont gérés par src/offline.
        globPatterns: ["**/*.{html,js,css,woff2,svg,png,webmanifest}"],
        navigateFallback: "index.html",
      },
    }),
  ],
  test: { include: ["src/**/*.test.{ts,tsx}", "scripts/**/*.test.ts"] },
});
