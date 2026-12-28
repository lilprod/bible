import type { ManifestOptions } from "vite-plugin-pwa";

/** Manifeste de l'application. Complété par le sous-projet 6 (icônes, raccourcis). */
export const manifest: Partial<ManifestOptions> = {
  id: "/",
  name: "Bible audio",
  short_name: "Bible audio",
  description: "Écouter la Bible en français, avec ou sans connexion.",
  lang: "fr",
  start_url: "/",
  scope: "/",
  display: "standalone",
  background_color: "#ffffff",
  theme_color: "#ffffff",
};
