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
        // Petites et moyennes images comprises ; les grandes se gardent à mesure qu'on les voit.
        globPatterns: ["**/*.{html,js,css,woff2,svg,png,webmanifest}", "images/*-[sm].webp"],
        runtimeCaching: [
          {
            urlPattern: /\/images\/[\d-]+-l\.webp$/,
            handler: "CacheFirst",
            options: { cacheName: "grandes-images", expiration: { maxEntries: 40 }, cacheableResponse: { statuses: [200] } },
          },
        ],
        navigateFallback: "index.html",
      },
    }),
  ],
  test: { include: ["src/**/*.test.{ts,tsx}", "scripts/**/*.test.ts"] },
});
