/* enable strict mode */
"use strict";

import { settings } from './config.js';

/**
 * Standalone element checks — pure and context-free, so they are
 * module singletons instead of per-call factories.
 */
const IS = Object.freeze({
  Card: elem => elem.classList.contains("card"),
  Cell: elem => elem.classList.contains("cell"),
  RowHead: elem => elem.classList.contains("row-head"),
  ColHead: elem => elem.classList.contains("column-head"),
  Blocked: elem => elem.classList.contains("block"),
  Occupied: elem => elem.querySelector("board-card") !== null,
});

/**
 * Standalone single-element effects (pure, context-free).
 */
const EFFECT = Object.freeze({
  Select: card => card.classList.add("select"),
  Deselect: card => card.classList.remove("select"),
  Block: cell => cell.classList.add("block"),
  Unblock: cell => cell.classList.remove("block"),
});

/**
 * Components are helper functions for retrieving main app components.
 */
const initComponent = (context) => {
  return Object.freeze({
    Root: () => context,
    Dock: () => context.querySelector('board-dock'),
    Grid: () => context.querySelector('table[is="board-grid"]'),
    Constraint: () => context.querySelector('board-constraints'),
    Schema: () => context.querySelector('board-schema'),
    Help: () => context.querySelector("board-help"),
  })
};

/**
 * Lookups are helper functions that find components to act on.
 * Lookup functions should not apply any effects.
 * They iterate instead of building selectors from user-defined
 * labels, so labels may safely contain quotes.
 *
 * The canonical collections are the Board getters (rows / columns /
 * cards); lookups delegate to them so there is a single source of
 * truth for "what is on the board".
 */
const initLookup = (component) => {
  return Object.freeze({
    ActiveCard: () => component.Root().activeCard,
    AllCards: () => component.Root().cards,
    RowIds: () => component.Root().rows,
    ColIds: () => component.Root().columns,
    CardFromId: (id) => component.Root().cards.find(card => card.id === id),
    CellFromRowCol: (rowId, colId) => {
      let grid = component.Grid();
      if (!grid) { return undefined; }
      let colIndex = Array.from(grid.headerRow.cells)
        .findIndex(cell => cell.id === colId);
      if (colIndex < 0) { return undefined; }
      let row = Array.from(grid.body.rows).find(tr => tr.id === rowId);
      return row ? row.cells[colIndex] : undefined;
    },
    BlockedCells: (card) => {
      return component.Constraint().query({card: card})
      .map(cardAndCell => cardAndCell[1]);
    },
  });
};

/**
 * Serialises the whole board (same shape as the JSON export).
 * Collections come from the Board getters — the canonical source.
 */
const exportBoardJSON = (context) => {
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
 * The single autosave implementation — used by the command wrapper
 * (after every command) and by the update-text listener (plain text
 * edits that bypass commands, e.g. card attribute values).
 */
const saveBoard = (context) => {
  try {
    localStorage.setItem(
      settings.STORAGE_KEY,
      JSON.stringify(exportBoardJSON(context)),
    );
  } catch (error) {
    console.warn("gridly: autosave failed", error);
  }
};

/**
 * Rebuilds the board from JSON. Accepts the current export format and
 * the legacy PWOPScheduler shapes (rows/columns as {id} objects,
 * card fields as [{label, value}] arrays, constraints as
 * [cardJson, cellJson] pairs or {card, cell:{row, column}} objects).
 */
const importBoardJSON = (context, json) => {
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
        if (IS.Occupied(cell)) { cmd.EmptyCell(cell); }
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
};

/**
 * Returns cards in `cell` to the dock and drops the cell's
 * constraints. The single implementation of "this cell is going
 * away / being handed back" — used by EmptyCell (swap), RemoveRow
 * and RemoveColumn.
 */
const evacuateCell = (cell, dock, constraint) => {
  cell.querySelectorAll("board-card").forEach(card => dock.adopt(card));
  constraint.remove({ cell: cell });
};

/**
 * Uses Command pattern to encapsulate actions
 * to be executed.
 * See https://www.dofactory.com/javascript/design-patterns/command
 * Every command is wrapped so that the board is autosaved to
 * localStorage after it runs.
 */

const initCommand = (context) => {
  const component = initComponent(context);
  const lookup = initLookup(component);

  /**
   * Shared rename guard: labels are structure, editable only in
   * Edit mode.
   */
  const inEditMode = () => context.dataset.mode === "edit";

  /**
   * Shared label rename: trim, revert on empty/no-change, duplicate
   * check with alert, then apply + refresh constraint captions.
   * Used by RenameCard, RenameRow and RenameColumn.
   */
  const renameLabel = ({ input, currentId, otherIds, what, apply }) => {
    const newId = input.value.trim();
    if (!newId || newId === currentId) {
      input.value = currentId;
      return;
    }
    if (otherIds.includes(newId)) {
      window.alert(`A ${what} labelled "${newId}" already exists.`);
      input.value = currentId;
      return;
    }
    apply(newId);
    component.Constraint().refreshAll();
  };

  const commands = {

    UpdateHelp: function(helpContents) {
      component.Help().update(helpContents);
    },

    SelectCard: function(card = null) {
      // Sets active card (if card is null, deselects card)
      // Applies block styling on constrained cells
      // See also: ToggleConstraint
      let activeCard = lookup.ActiveCard();
      if (activeCard) {
        EFFECT.Deselect(activeCard);
        lookup.BlockedCells(activeCard).forEach(
          cell => EFFECT.Unblock(cell)
        );
      };
      if (card) {
        EFFECT.Select(card);
        lookup.BlockedCells(card).forEach(
          cell => EFFECT.Block(cell)
        );
      }
      component.Root().activeCard = card;
    },

    AddConstraint: function(cardId, rowId, colId) {
      let card = lookup.CardFromId(cardId);
      let cell = lookup.CellFromRowCol(rowId, colId);
      if (card && cell) {
        component.Constraint().add({card: card, cell: cell});
      }
    },

    ToggleConstraint: function(query) {
      // If the query returns a constraint, remove it.
      // Otherwise, add it.
      // See also: SelectCard

      // ToggleConstraint requires both card and cell to be specified in the query (this should only return one result)
      console.assert(query.card && query.cell, `ToggleConstraint() query argument ${query} is missing "card" and/or "cell" keys`)
      let cardIsActive = (query.card === lookup.ActiveCard()) ? true : false;
      let constraint = component.Constraint();

      if (constraint.contains(query)) {
        constraint.remove(query);
        if (cardIsActive) EFFECT.Unblock(query.cell);
      } else {
        constraint.add(query);
        if (cardIsActive) EFFECT.Block(query.cell);
      }
    },

    EmptyCell: function(cell) {
      // Hand the cell's occupant(s) back to the dock
      evacuateCell(cell, component.Dock(), component.Constraint());
    },

    AddCard: function(newId) {
      newId = newId ? newId : window.prompt("Enter label for new card", settings.PLACEHOLDER);
      if (!newId) { return null; }  // prompt cancelled
      if (lookup.AllCards().some(card => card.id === newId)) {
        window.alert(`A card labelled "${newId}" already exists.`);
        return null;
      }
      component.Dock().insertCard(newId);
      const card = lookup.CardFromId(newId);
      // Cards upgrade while disconnected, so the schema must be
      // applied here (FieldList's own constructor sync can't see
      // the board at construction time)
      if (card) { card.fieldList.setSchema([...(context.attributes ?? [])]); }
      return newId;
    },

    MoveCard: function(card, destination) {
      // See also: EmptyCell
      destination.adopt(card);
    },

    RemoveCard: function(card) {
      component.Constraint().remove({card: card});
      card.remove();
    },

    RenameCard: function(card) {
      if (!inEditMode()) { return; }
      renameLabel({
        input: card.querySelector("input.card-name"),
        currentId: card.id,
        otherIds: lookup.AllCards()
          .filter(other => other !== card)
          .map(other => other.id),
        what: "card",
        apply: (newId) => { card.id = newId; },
      });
    },

    AddRow: function(newId) {
      if (newId && lookup.RowIds().includes(newId)) {
        window.alert(`A row labelled "${newId}" already exists.`);
        return null;
      }
      return component.Grid().insertRow(-1, newId);
    },

    RenameRow: function(header) {
      if (!inEditMode()) { return; }
      renameLabel({
        input: header.querySelector("input.head-name"),
        currentId: header.id,
        otherIds: lookup.RowIds().filter(id => id !== header.id),
        what: "row",
        apply: (newId) => { header.closest("tr").id = newId; },  // Row setter syncs th + input
      });
    },

    RemoveRow: function(target) {
      const row = target.closest("tr");
      if (!row || row.parentElement.tagName !== "TBODY") { return; }
      Array.from(row.querySelectorAll("td")).forEach(
        cell => evacuateCell(cell, component.Dock(), component.Constraint())
      );
      row.remove();
    },

    AddColumn: function(newId) {
      if (newId && lookup.ColIds().includes(newId)) {
        window.alert(`A column labelled "${newId}" already exists.`);
        return null;
      }
      return component.Grid().insertColumn(-1, newId);
    },

    RenameColumn: function(header) {
      if (!inEditMode()) { return; }
      renameLabel({
        input: header.querySelector("input.head-name"),
        currentId: header.id,
        otherIds: lookup.ColIds().filter(id => id !== header.id),
        what: "column",
        apply: (newId) => { header.id = newId; },
      });
    },

    RemoveColumn: function(target) {
      const header = target.closest(".column-head");
      const grid = component.Grid();
      if (!header || !grid) { return; }
      const colIndex = header.cellIndex;
      Array.from(grid.body.rows).forEach(row => {
        const cell = row.cells[colIndex];
        if (cell) {
          evacuateCell(cell, component.Dock(), component.Constraint());
          cell.remove();
        }
      });
      header.remove();
    },

    AddAttribute: function(newLabel) {
      newLabel = newLabel
        ? newLabel
        : window.prompt("Enter name for new attribute", "Attribute");
      if (!newLabel) { return null; }  // prompt cancelled
      const attributes = [...context.attributes, newLabel];
      context.attributes = attributes;
      lookup.AllCards().forEach(card => card.fieldList.setSchema(attributes));
      component.Schema().update();
      return newLabel;
    },

    RenameAttribute: function(oldLabel, newLabel) {
      if (!inEditMode()) { return; }
      newLabel = newLabel.trim();
      if (!newLabel || newLabel === oldLabel) { return; }
      if (context.attributes.includes(newLabel)) {
        window.alert(`An attribute named "${newLabel}" already exists.`);
        component.Schema().update();  // revert input
        return;
      }
      context.attributes = context.attributes.map(
        label => (label === oldLabel) ? newLabel : label
      );
      lookup.AllCards().forEach(card => {
        const values = card.fieldList.json();
        const renamed = Object.fromEntries(
          Object.entries(values).map(
            ([label, value]) => [(label === oldLabel) ? newLabel : label, value]
          )
        );
        card.fieldList.setSchema(context.attributes);
        card.fieldList.setValues(renamed);
      });
      component.Schema().update();
    },

    RemoveAttribute: function(label) {
      context.attributes = context.attributes.filter(
        attribute => attribute !== label
      );
      lookup.AllCards().forEach(card => card.fieldList.setSchema(context.attributes));
      component.Schema().update();
    },

    ClearBoard: function() {
      component.Root().reset();
    },

    ExportJSON: function() {
      return exportBoardJSON(context);
    },

    ExportExcel: function() {
      let grid = component.Grid();
      let tableJSON = [[null, ...context.columns]];
      Array.from(grid.body.rows).forEach(row => {
        const [rowHead, ...cells] = Array.from(row.cells);
        tableJSON.push([
          rowHead.id,
          ...cells.map(cell =>
            Array.from(cell.childNodes)
              .filter(node => node.nodeType === 1)
              .map(node => node.id)
              .join(', ')
          ),
        ]);
      });
      const attributes = context.attributes ?? [];
      const cardsJSON = [
        ["id", ...attributes],
        ...lookup.AllCards().map(card => [
          card.id,
          ...attributes.map(attribute => card.fieldList.json()[attribute] ?? ""),
        ]),
      ];
      return { grid: tableJSON, cards: cardsJSON };
    },
  }

  // Autosave after every command
  const wrapped = {};
  Object.keys(commands).forEach(name => {
    wrapped[name] = (...args) => {
      const result = commands[name](...args);
      saveBoard(context);
      return result;
    };
  });
  return Object.freeze(wrapped);
};

/**
 * Autosaves on plain text edits that bypass commands
 * (e.g. card attribute values), which dispatch Update.text.
 */
const initAutosave = (context) => {
  context.addEventListener("update-text", () => saveBoard(context));
};



export {
  IS, EFFECT, initComponent, initLookup, initCommand,
  exportBoardJSON, importBoardJSON, saveBoard, initAutosave,
};
