// En premier : `beforeinstallprompt` arrive tôt.
import { installer } from "./install";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { startAppearance } from "./app/appearance";
import { countOpening } from "./app/audience";
import { App } from "./screens/App";
import "./styles/index.css";

const root = document.getElementById("root");
if (!root) throw new Error("Élément #root introuvable");

// Safari iOS n'applique `:active` que si la page écoute le toucher.
document.addEventListener("touchstart", () => {}, { passive: true });
startAppearance();
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
// Après l'affichage, pour ne pas le ralentir. `installed` est vrai ici si l'on vient de l'icône.
const { installed } = installer.getSnapshot();
window.addEventListener("load", () => countOpening(installed), { once: true });
