// En premier : `beforeinstallprompt` arrive tôt.
import "./install";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { startAppearance } from "./app/appearance";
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
