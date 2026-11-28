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

export const helpContents = Object.freeze({
  IdleMode: [
    "Scheduling mode: click a card to select it, then click a cell to place it.",
    "Cells in red are blocked for the selected card by constraints.",
    "Untoggle scheduling mode to edit rows, columns, cards, and attributes.",
  ],
  IdleModeCardSelected: [
    "Click a cell to move the selected card there.",
    "Red cells are blocked for this card; click the dock to unplace it.",
    "Click another card to switch selection; click the background to deselect.",
  ],
  EditMode: [
    "Edit mode: add/rename/remove rows, columns, and cards.",
    "Define the card attributes in the Attributes panel below the grid.",
    "Select a card, then click cells to toggle blocked (red) constraints.",
  ],
  EditModeCardSelected: [
    "Click a cell to toggle a constraint (blocked = red) for the selected card.",
    "Open a card's Fields section to edit its attribute values.",
  ],
});
