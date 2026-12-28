import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

const root = document.getElementById("root");
if (!root) throw new Error("Élément #root introuvable");

// Remplacé par les écrans du sous-projet 5.
createRoot(root).render(
  <StrictMode>
    <h1>Bible audio</h1>
  </StrictMode>,
);
