/* enable strict mode */
"use strict";

/*
 * gridly — a generalised grid scheduler.
 * Evolved from PWOPScheduler (BSD-licensed drag-planner prototype).
 */

import { initStateMachine } from "./state.js";
import { importBoardJSON } from "./command.js";
import { settings } from "./config.js";

import { Board } from "./component/Board.js";
customElements.define('board-app', Board);

const app = document.querySelector("board-app");
const state = initStateMachine(app);

// PWA: offline support via service worker
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js")
      .catch(error => console.warn("gridly: service worker registration failed", error));
  });
}

// Demo seed: a small generic board showing every feature
const demoData = {
  attributes: ["Owner", "Duration"],
  rows: ["Monday", "Tuesday", "Wednesday"],
  columns: ["Room A", "Room B", "Room C"],
  cards: [
    { id: "Card 1", fields: { "Owner": "Alice", "Duration": "30 min" } },
    { id: "Card 2", fields: { "Owner": "Bob", "Duration": "45 min" } },
    { id: "Card 3", fields: { "Duration": "1 h" } },
    { id: "Card 4", fields: {} },
    { id: "Card 5", fields: {} },
    { id: "Card 6", fields: {} },
  ],
  constraints: [
    { card: "Card 1", row: "Monday", column: "Room A" },
    { card: "Card 1", row: "Monday", column: "Room B" },
    { card: "Card 2", row: "Wednesday", column: "Room C" },
  ],
};

// Restore the saved board (localStorage), else load the demo seed
function boot() {
  let data = null;
  try {
    const raw = localStorage.getItem(settings.STORAGE_KEY);
    if (raw) { data = JSON.parse(raw); }
  } catch (error) {
    console.warn("gridly: could not restore saved board", error);
  }
  const hasContent = data && (
    (data.rows && data.rows.length > 0) ||
    (data.columns && data.columns.length > 0) ||
    (data.cards && data.cards.length > 0)
  );
  if (data) {
    if (hasContent) {
      console.log("gridly: restoring saved board");
      importBoardJSON(app, data);
    }
    // else: saved empty board (user cleared it) — keep it empty
  } else {
    console.log("gridly: loading demo board");
    importBoardJSON(app, demoData);
  }
}

boot();
