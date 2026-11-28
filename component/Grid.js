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
    // Drag & drop: live valid/invalid feedback, then reuse the FSM
    // click-cell flow on drop (blocked rejection, swaps, autosave)
    this.ondragover = (event) => {
      event.preventDefault();
      event.dataTransfer.dropEffect = this.isDropAllowed() ? "move" : "none";
      this.classList.add(
        this.isDropAllowed() ? "drag-over-valid" : "drag-over-invalid"
      );
    };
    this.ondragleave = () => {
      this.classList.remove("drag-over-valid", "drag-over-invalid");
    };
    this.ondrop = (event) => {
      event.preventDefault();
      this.classList.remove("drag-over-valid", "drag-over-invalid");
      const board = this.closest("board-app");
      if (board && board.activeCard) {
        this.dispatchEvent(Click.cell);
      }
    };
  }
  isDropAllowed() {
    const board = this.closest("board-app");
    const card = board && board.activeCard;
    if (!card) { return false; }
    const constraints = board.querySelector("board-constraints");
    if (!constraints) { return true; }
    return !constraints.contains({ card: card, cell: this });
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
      <input is="editable-text" class="head-name" title="Rename row" />
      <button class="remove-row edit-mode" title="Remove this row">−</button>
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
      <input is="editable-text" class="head-name" title="Rename column" />
      <button class="remove-column edit-mode" title="Remove this column">−</button>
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
        <td id="new-column" class="mark blank edit-mode">
          <button class="add-column" title="Add a column">+ Column</button>
        </td>
      </tr>
    `;
    this.headerRow = this.tHead.querySelector("tr#header-row");
    replaceEvent(
      this.headerRow.querySelector("button.add-column"),
      "onclick", this.headerRow.querySelector("td.edit-mode"), Click.columnAdd
    );
    this.body = this.createTBody();
    this.createTFoot();
    this.tFoot.innerHTML = `
      <tr id="footer-row" class="edit-mode">
        <td id="new-row" class="mark blank edit-mode">
          <button class="add-row" title="Add a row">+ Row</button>
        </td>
      </tr>
    `;
    this.footerRow = this.tFoot.querySelector("tr#footer-row");
    replaceEvent(
      this.footerRow.querySelector("button.add-row"), "onclick",
      this.footerRow.querySelector("td.edit-mode"), Click.rowAdd
    );
  }
  insertRow(index = -1, newId) {
    // create row
    newId = newId ? newId : window.prompt("Enter label for new row", settings.PLACEHOLDER);
    if (!newId) { return null; }  // prompt cancelled
    // insert into grid
    const row = new Row(newId);
    this.body.insertBefore(row, null);
    // add cells for each existing column (header row = corner td,
    // column headers ..., new-column td)
    Array.from(this.headerRow.cells).slice(1, -1).forEach(
      () => row.appendChild(new DropCell())
    );
    return newId;
  }
  insertColumn(index = -1, newId) {
    newId = newId ? newId : window.prompt("Enter label for new column", settings.PLACEHOLDER);
    if (!newId) { return null; }  // prompt cancelled
    let th = new ColumnHeader(newId);
    // insert header into header row
    this.headerRow.insertBefore(th, this.headerRow.lastElementChild);
    // add cells for each row
    Array.from(this.body.rows).forEach(
      tr => tr.appendChild(new DropCell())
    );
    return newId;
  }
}



export { Grid };
