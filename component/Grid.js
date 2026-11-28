/* enable strict mode */
"use strict";

import { settings, label } from '../config.js';

import { replaceEvent, Click, Hover, Toggle, Update } from "../event.js";

// https://medium.com/beginners-guide-to-mobile-web-development/super-and-extends-in-javascript-es6-understanding-the-tough-parts-6120372d3420



class DropCell extends HTMLTableCellElement {
  constructor() {
    super();
    this.classList.add("drop", "cell");
    replaceEvent(this, "onclick", this, Click.cell);
    // Right-click blocks/unblocks the cell for the selected card
    this.oncontextmenu = (event) => {
      event.preventDefault();
      event.stopPropagation();
      this.dispatchEvent(Click.block);
    };
    // Drag & drop: live feedback (green = place, orange = replace,
    // red = blocked), then reuse the FSM click-cell flow on drop
    // (blocked rejection, swaps, autosave)
    this.ondragover = (event) => {
      event.preventDefault();
      const allowed = this.isDropAllowed();
      const replacing = this.replaceTarget();
      event.dataTransfer.dropEffect = allowed ? "move" : "none";
      this.classList.toggle("drag-over-valid", allowed && !replacing);
      this.classList.toggle("drag-over-replace", allowed && !!replacing);
      this.classList.toggle("drag-over-invalid", !allowed);
    };
    this.ondragleave = () => this.clearDragClasses();
    this.ondrop = (event) => {
      event.preventDefault();
      this.clearDragClasses();
      const board = this.closest("board-app");
      if (board && board.activeCard) {
        this.dispatchEvent(Click.cell);
      }
    };
  }
  clearDragClasses() {
    this.classList.remove("drag-over-valid", "drag-over-invalid", "drag-over-replace");
  }
  isDropAllowed() {
    const board = this.closest("board-app");
    const card = board && board.activeCard;
    if (!card) { return false; }
    const constraints = board.querySelector("board-constraints");
    if (!constraints) { return true; }
    return !constraints.contains({ card: card, cell: this });
  }
  replaceTarget() {
    // The card that would be replaced by a drop here, if any
    const board = this.closest("board-app");
    const card = board && board.activeCard;
    if (!card) { return null; }
    const occupant = this.querySelector("board-card");
    return (occupant && occupant !== card) ? occupant : null;
  }
  get id() { return `Row "${this.parentRow.id}", Column "${this.parentColumn.id}"`; }
  get rowId() { return this.parentRow.id; }
  get colId() { return this.parentColumn.id; }
  get parentRow() { return this.closest("tr"); }
  get parentColumn() {
    let tHead = this.closest("table").tHead;
    let colHead = Array.from(tHead.querySelector("tr").cells)[this.cellIndex];
    return colHead;
  }
  adopt(card) { this.appendChild(card); }
  json() { return {
    element: "cell",
    row: this.rowId,
    column: this.colId,
  }}
}
customElements.define('drop-cell', DropCell, { extends: 'td' });

/**
 * A custom TH element at the start of each row.
 * The id (row label) is edited via the embedded input.
 */
class RowHeader extends HTMLTableCellElement {
  constructor() {
    super();
    this.classList.add("mark", "dark", "row-head");
    this.innerHTML = `
      <span class="head-wrap">
        <input is="editable-text" class="head-name" title="Rename row" />
        <button class="remove-row edit-mode" title="Remove this row"><svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M2.5 4.5h11M5.5 4.5v-2h5v2M4 4.5l.7 9h6.6l.7-9M6.5 7v4.5M9.5 7v4.5" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg></button>
      </span>
    `;
    const input = this.querySelector("input.head-name");
    input.value = this.getAttribute("id") ?? "";
    input.addEventListener("change", () => this.dispatchEvent(Update.label));
    // Removal is wired to the button only, so clicking the name
    // input does not remove the row.
    replaceEvent(
      this.querySelector("button.remove-row"), "onclick",
      this, Click.rowRemove,
    );
  }
  get id() { return this.getAttribute('id'); }
  set id(newId) {
    this.setAttribute('id', newId);
    const input = this.querySelector("input.head-name");
    if (input) { input.value = newId; }
  }
  json() { return this.id; }
}
customElements.define('row-header', RowHeader, {extends: 'th'});

/**
 * A custom TH element at the top of each column.
 * The id (column label) is edited via the embedded input.
 */
class ColumnHeader extends HTMLTableCellElement {
  constructor(newId=null) {
    super();
    this.classList.add("mark", "dark", "column-head");
    this.innerHTML = `
      <span class="head-wrap">
        <input is="editable-text" class="head-name" title="Rename column" />
        <button class="remove-column edit-mode" title="Remove this column"><svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M2.5 4.5h11M5.5 4.5v-2h5v2M4 4.5l.7 9h6.6l.7-9M6.5 7v4.5M9.5 7v4.5" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg></button>
      </span>
    `;
    if (newId) { this.id = newId; }
    const input = this.querySelector("input.head-name");
    if (!input.value) { input.value = this.getAttribute("id") ?? ""; }
    input.addEventListener("change", () => this.dispatchEvent(Update.label));
    // Removal is wired to the button only, so clicking the name
    // input does not remove the column.
    replaceEvent(
      this.querySelector("button.remove-column"), "onclick",
      this, Click.columnRemove,
    );
  }
  get id() { return this.getAttribute('id'); }
  set id(newId) {
    this.setAttribute('id', newId);
    const input = this.querySelector("input.head-name");
    if (input) { input.value = newId; }
  }
  json() { return this.id; }
}
customElements.define('column-header', ColumnHeader, {extends: 'th'});

class Row extends HTMLTableRowElement {
  constructor(rowId) {
    super();
    this.innerHTML = `<th is="row-header"></th>`;
    this.id = rowId;
  }
  get id() { return this.querySelector("th").id; }
  set id(newId) {
    // Sets the th id (and its name input) and the tr id
    const th = this.querySelector("th");
    th.id = newId;
    this.setAttribute("id", newId);
  }
}
customElements.define('data-row', Row, { extends: 'tr' });

class Grid extends HTMLTableElement {
  constructor() {
    super();
    this.createTHead();
    this.tHead.innerHTML = `
      <tr id="header-row">
        <td class="mark blank corner"></td>
      </tr>
    `;
    this.headerRow = this.tHead.querySelector("tr#header-row");
    this.body = this.createTBody();
  }
  insertRow(index = -1, newId) {
    // create row
    newId = newId ? newId : window.prompt("Enter label for new row", settings.PLACEHOLDER);
    if (!newId) { return null; }  // prompt cancelled
    // insert into grid
    const row = new Row(newId);
    this.body.insertBefore(row, null);
    // add cells for each existing column (header row = corner td +
    // column headers)
    Array.from(this.headerRow.cells).slice(1).forEach(
      () => row.appendChild(new DropCell())
    );
    return newId;
  }
  insertColumn(index = -1, newId) {
    newId = newId ? newId : window.prompt("Enter label for new column", settings.PLACEHOLDER);
    if (!newId) { return null; }  // prompt cancelled
    let th = new ColumnHeader(newId);
    // append header into header row
    this.headerRow.insertBefore(th, null);
    // add cells for each row
    Array.from(this.body.rows).forEach(
      tr => tr.appendChild(new DropCell())
    );
    return newId;
  }
}



export { Grid };
