/* enable strict mode */
"use strict";

export const settings = {
  HEADER_COL_WIDTH: 120,
  DATA_COL_WIDTH: 100,
  PLACEHOLDER: "Unnamed",
  DELIM: ':::',
  STORAGE_KEY: "gridly:board",
};

export const label = Object.freeze({  // prevent accidental modification
  'DOCK': 'dock',
  'ROW': 'row',
  'COLUMN': 'column',
  'CELL': 'cell',
  'CARD': 'card',
  'CONSTRAINT': 'constraint',
  'ATTRIBUTE': 'attribute',
});

/**
 * Contextual help, keyed by [mode][state].
 * Modes: scheduling (default) | edit (board structure).
 */
export const helpContents = Object.freeze({
  scheduling: {
    Idle: [
      "Drag a card from the left onto the grid — or click a card, then click a cell.",
      "Red cells are unavailable for the selected card. Right-click a cell to block or unblock it.",
      "Switch to \u201cEdit board\u201d to add or rename rows, columns, cards, and attributes.",
    ],
    CardSelected: [
      "Click or drag the selected card onto any cell. Red cells are blocked for it.",
      "Right-click a cell to block or unblock it for this card. Click the background or press Esc to deselect.",
    ],
  },
  edit: {
    Idle: [
      "Rename any row, column, or card by editing its label. Use the + buttons to add rows, columns, and cards.",
      "Add card attributes below the grid; every card gets a field for each one.",
      "Switch to \u201cSchedule\u201d to place cards on the grid.",
    ],
    CardSelected: [
      "Rename labels with the inputs. Right-click a cell to block or unblock it for the selected card.",
      "Open a card's Fields to edit attribute values.",
    ],
  },
});
