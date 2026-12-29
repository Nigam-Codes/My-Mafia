import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import "./styles.css";

createRoot(document.getElementById("root")).render(<App />);

// Installed-app support. Updates wait for a tap: never swap versions mid-game.
if (import.meta.env.PROD && !import.meta.env.VITE_PREVIEW && "serviceWorker" in navigator) {
  let going = false;
  navigator.serviceWorker.register("./sw.js").then((reg) => {
    const tell = () => window.dispatchEvent(new Event("app-update"));
    if (reg.waiting && navigator.serviceWorker.controller) tell();
    reg.addEventListener("updatefound", () => { const w = reg.installing; w?.addEventListener("statechange", () => w.state === "installed" && navigator.serviceWorker.controller && tell()); });
    window.addEventListener("app-update-go", () => { going = true; reg.waiting ? reg.waiting.postMessage("skip-waiting") : location.reload(); });
  }).catch(() => { /* works without it */ });
  navigator.serviceWorker.addEventListener("controllerchange", () => going && location.reload());
}
