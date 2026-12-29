import type { ManifestOptions } from "vite-plugin-pwa";

/** Manifeste de l'application. Icônes dans public/icons (voir public/icon.svg pour la source). */
export const manifest: Partial<ManifestOptions> = {
  id: "/",
  name: "Bible audio",
  short_name: "Bible audio",
  description: "Écouter la Bible en français, avec ou sans connexion.",
  lang: "fr",
  start_url: "/",
  scope: "/",
  display: "standalone",
  orientation: "any",
  categories: ["books", "music", "education"],
  background_color: "#121212",
  theme_color: "#121212",
  icons: [
    { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
    { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
  ],
  shortcuts: [
    {
      name: "Recherche",
      short_name: "Recherche",
      url: "/#recherche",
      icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
    },
    {
      name: "Bibliothèque",
      short_name: "Bibliothèque",
      url: "/#bibliotheque",
      icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
    },
    {
      name: "Téléchargements",
      short_name: "Téléchargements",
      url: "/#telechargements",
      icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
    },
  ],
};
