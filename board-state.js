/* enable strict mode */
"use strict";

import { settings } from './config.js';
import { initComponent, initLookup, initCommand } from './command.js';

/**
 * ── Canonical board format ─────────────────────────────────────────
 *
 * {
 *   version: 1,              // envelope version (storage only)
 *   board: {
 *     attributes: ["Owner", "Duration"],          // ordered schema
 *     rows: ["Monday", ...],                      // ordered labels
 *     columns: ["Room A", ...],                   // ordered labels
 *     cards: [{
 *       id: "Card 1",
 *       fields: { Owner: "Alice" },               // keyed by attribute
 *       in: { element: "dock" }
 *           | { element: "cell", row: "Monday", column: "Room A" },
 *     }, ...],
 *     constraints: [{ card, row, column }, ...],  // blocked cells
 *   },
 * }
 *
 * The envelope exists so future formats can migrate: bump VERSION,
 * add a case to loadBoard(), keep old cases working.
 */

export const STORAGE_VERSION = 1;

/**
 * Serialises the whole board (the `board` half of the envelope).
 * Collections come from the Board getters — the canonical source.
 */
export const exportBoardJSON = (context) => {
  const constraints = context.querySelector("board-constraints");
  return {
    attributes: [...(context.attributes ?? [])],
    rows: context.rows,
    columns: context.columns,
    cards: context.cards.map(card => card.json()),
    constraints: constraints ? constraints.json() : [],
  };
};

/**
 * Rebuilds the board from JSON. Accepts the current format and the
 * legacy PWOPScheduler shapes (rows/columns as {id} objects, card
 * fields as [{label, value}] arrays, constraints as [cardJson,
 * cellJson] pairs or {card, cell:{row, column}} objects).
 */
export const importBoardJSON = (context, json, { resetHistory = true } = {}) => {
  if (!json) { return; }
  const board = context;
  const component = initComponent(board);
  const lookup = initLookup(component);

  board.reset();

  const cmd = initCommand(board);
  const normId = (value) =>
    (typeof value === "string") ? value :
    (value && typeof value.id === "string") ? value.id : null;
  const normFields = (fields) => {
    if (Array.isArray(fields)) {
      return Object.fromEntries(fields.map(f => [f.label, f.value]));
    }
    return (fields && typeof fields === "object") ? fields : {};
  };

  if (Array.isArray(json.attributes)) {
    board.attributes = json.attributes.map(attr =>
      (typeof attr === "string") ? attr : attr.label
    ).filter(Boolean);
    const schema = component.Schema();
    if (schema) { schema.update(); }
  } else {
    // Legacy boards have no schema: derive one from the union of the
    // cards' field labels (first-seen order) so values survive import
    const derived = [];
    (json.cards || []).forEach(entry => {
      Object.keys(normFields(entry?.fields)).forEach(label => {
        if (label && !derived.includes(label)) { derived.push(label); }
      });
    });
    if (derived.length > 0) {
      board.attributes = derived;
      const schema = component.Schema();
      if (schema) { schema.update(); }
    }
  }

  (json.rows || []).map(normId).filter(Boolean)
    .forEach(id => cmd.AddRow(id));
  (json.columns || []).map(normId).filter(Boolean)
    .forEach(id => cmd.AddColumn(id));

  (json.cards || []).forEach(entry => {
    if (!entry) { return; }
    // legacy seed shape: {"card": "NY001"}
    const id = normId(typeof entry === "string" ? entry : entry.id ?? entry.card);
    if (!id) { return; }
    cmd.AddCard(id);
    const card = lookup.CardFromId(id);
    if (!card) { return; }
    const fields = normFields(entry.fields);
    if (Object.keys(fields).length > 0) { card.fieldList.setValues(fields); }
    const where = entry.in || {};
    if (where.element === "cell" && where.row && where.column) {
      const cell = lookup.CellFromRowCol(where.row, where.column);
      if (cell) {
        if (IS_Occupied(cell)) { cmd.EmptyCell(cell); }
        cmd.MoveCard(card, cell);
      }
    }
    // where.element === "dock": card is already in the dock
  });

  (json.constraints || []).forEach(constraint => {
    let cardId, rowId, colId;
    if (Array.isArray(constraint)) {
      // legacy export shape: [cardJson, cellJson]
      cardId = normId(constraint[0]);
      rowId = normId(constraint[1]?.row);
      colId = normId(constraint[1]?.column);
    } else if (constraint.cell) {
      cardId = normId(constraint.card);
      rowId = normId(constraint.cell.row);
      colId = normId(constraint.cell.column);
    } else {
      cardId = normId(constraint.card);
      rowId = normId(constraint.row);
      colId = normId(constraint.column);
    }
    if (cardId && rowId && colId) {
      cmd.AddConstraint(cardId, rowId, colId);
    }
  });

  // All label inputs were created after the last setMode call, so
  // their readOnly state is stale — re-apply the current mode.
  board.setMode(board.dataset.mode ?? "scheduling");

  // A rebuilt board starts a fresh history baseline (undo does not
  // step back through seeding/import intermediates) — except when the
  // rebuild IS an undo/redo restore.
  if (resetHistory) { historyFor(board).clear(); }
};

// Local occupancy check — avoids a circular import of command.js IS.
const IS_Occupied = (cell) => cell.querySelector("board-card") !== null;

/**
 * Versioned persistence: the single implementation of reading and
 * writing the board to localStorage.
 */
export const saveBoard = (context) => {
  try {
    localStorage.setItem(settings.STORAGE_KEY, JSON.stringify({
      version: STORAGE_VERSION,
      board: exportBoardJSON(context),
    }));
  } catch (error) {
    console.warn("gridly: autosave failed", error);
  }
};

/**
 * Returns the stored board, or null. Understands the current
 * versioned envelope and the legacy unversioned format.
 */
export const loadBoard = () => {
  try {
    const raw = localStorage.getItem(settings.STORAGE_KEY);
    if (!raw) { return null; }
    const parsed = JSON.parse(raw);
    if (parsed?.version === STORAGE_VERSION && parsed.board) {
      return parsed.board;
    }
    // Legacy v0: the board object was stored without an envelope
    if (parsed && (parsed.rows || parsed.columns || parsed.cards)) {
      return parsed;
    }
    return null;
  } catch (error) {
    console.warn("gridly: could not read saved board", error);
    return null;
  }
};

/**
 * Undo/redo history built on whole-board snapshots. Commands capture
 * before they run; undo/redo restore via importBoardJSON.
 */
const HISTORY_LIMIT = 50;

/**
 * One history instance per board — command.js captures into it,
 * state.js drives undo/redo from it. A per-context singleton, so
 * multiple initCommand instances can never split the stacks.
 */
const histories = new WeakMap();

export const historyFor = (context) => {
  if (!histories.has(context)) {
    const undoStack = [];
    const redoStack = [];
    let restoring = false;  // suppress capture during undo/redo rebuilds
    histories.set(context, Object.freeze({
      capture: () => {
        if (restoring) { return; }  // a restore's own wrapped commands must not wipe the stacks
        undoStack.push(JSON.stringify(exportBoardJSON(context)));
        if (undoStack.length > HISTORY_LIMIT) { undoStack.shift(); }
        redoStack.length = 0;
      },
      discardCapture: () => { undoStack.pop(); },
      /** Imports and rebuilds start a new history baseline. */
      clear: () => { undoStack.length = 0; redoStack.length = 0; },
      undo: () => {
        if (undoStack.length === 0) { return false; }
        redoStack.push(JSON.stringify(exportBoardJSON(context)));
        restoring = true;
        try { importBoardJSON(context, JSON.parse(undoStack.pop()), { resetHistory: false }); }
        finally { restoring = false; }
        return true;
      },
      redo: () => {
        if (redoStack.length === 0) { return false; }
        undoStack.push(JSON.stringify(exportBoardJSON(context)));
        restoring = true;
        try { importBoardJSON(context, JSON.parse(redoStack.pop()), { resetHistory: false }); }
        finally { restoring = false; }
        return true;
      },
      canUndo: () => undoStack.length > 0,
      canRedo: () => redoStack.length > 0,
    }));
  }
  return histories.get(context);
};
