# gridly architecture

A no-build vanilla-JS PWA: ES modules + custom elements, DOM-centric
state, autosaved to localStorage. This maps how a user action travels
through the layers.

```
 DOM events (click/drag/right-click/keyboard)
   → replaceEvent() translates native events into vocabulary events
     (event.js: Click.card, Click.cell, Click.block, Update.label …)
   → FSM (state.js) — two states (Idle, CardSelected); every handler
     is registered on both, behaviour depends on selection not state
   → commands (command.js) — the ONLY way state mutates; each runs,
     then board-state.js captures history + autosaves
   → DOM mutation — the DOM is the data model; web components in
     component/ render and host the interactive elements
   → persistence (board-state.js) — versioned envelope in localStorage
     under "gridly:board"; exportBoardJSON/importBoardJSON are the
     serialization boundary (file import/export and undo/redo reuse it)
```

## Layers

| File | Responsibility |
|---|---|
| `event.js` | event vocabulary + `replaceEvent()` retargeting |
| `state.js` | FSM, handler wiring, help bar (single `syncHelp`), undo/redo + keyboard shortcuts |
| `command.js` | all mutations (Command pattern); `initCommand` wraps every command with history capture + autosave |
| `board-state.js` | canonical board format, versioned persistence, import/export, undo/redo snapshots |
| `component/*` | web components (board, grid, card, dock, schema, constraints, dialog, fields) |

## Invariants worth knowing

- **Labels are structure.** Row/column/card/attribute labels are
  editable only in Edit mode (readOnly + command guards) — placement
  data (card fields) stays editable in Placement.
- **The Board getters are canonical** for "what is on the board"
  (`rows`, `columns`, `cards` on `board-app`); lookups and export
  delegate to them.
- **One writer per concern.** Help bar: `syncHelp`. Persistence:
  `saveBoard`. Cell evacuation: `evacuateCell`. Renames: `renameLabel`.
  Header elements: `makeHeaderClass`. Constraint matching: `matchRules`.
  Don't add a second implementation of any of these.
- **Placement affordances are CSS-gated** on `board-app:has(.card.select)`
  (style.css) — no JS style injection. Green `+` = place, orange `⇄` =
  replace, red hatch = blocked; blue is reserved for selection.
- **Prompting is the caller's job.** Commands take explicit values;
  interaction-layer handlers (state.js) collect input via
  `<board-dialog>` and then call the command. Commands stay synchronous.
- **Cancelled commands return null** and discard their history capture.

## Board format

See the schema comment at the top of `board-state.js`. Storage envelope:
`{ version: 1, board }` in localStorage under `gridly:board`. Legacy
unversioned boards load as v0. File import additionally accepts legacy
PWOPScheduler shapes (see `importBoardJSON`).
