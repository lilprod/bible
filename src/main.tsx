// En premier : `beforeinstallprompt` arrive tôt.
import "./install";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { startAppearance } from "./app/appearance";
import { App } from "./screens/App";
import "./styles/index.css";

const root = document.getElementById("root");
if (!root) throw new Error("Élément #root introuvable");

startAppearance();
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
