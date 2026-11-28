/* enable strict mode */
"use strict";

export const settings = {
  HEADER_COL_WIDTH: 120,
  DATA_COL_WIDTH: 100,
  PLACEHOLDER: "Unnamed",
  DELIM: ':::',
};

export const label = Object.freeze({  // prevent accidental modification
  'DOCK': 'dock',
  'ROW': 'row',
  'COLUMN': 'column',
  'CELL': 'cell',
  'CARD': 'card',
  'CONSTRAINT': 'constraint',
});

export const helpContents = Object.freeze({
  IdleMode: [
    "Click a card to select it.",
    "Untoggle scheduling mode to make changes to cards, rows, columns, and constraints.",
  ],
  IdleModeCardSelected: [
    "Cells in red are blocked by constraints.",
    "Click a cell to move the card there.",
    "Click another card to select it.",
    "Untoggle scheduling mode to make changes to cards, rows, columns, and constraints.",
  ],
  EditMode: [
    "Click a card to select it.",
  ],
  EditModeCardSelected: [
    "Cells in red are blocked by constraints.",
    "Click a cell to toggle constraints.",
    "Click another card to select it.",
    "Toggle scheduling mode to move cards into cells.",
  ],
});