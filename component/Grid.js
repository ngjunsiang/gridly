/* enable strict mode */
"use strict";

import { settings, label } from '../config.js';

import { replaceEvent, Click, Hover, Toggle } from "../event.js";

import { CSSToggle } from "./Toggle.js";
customElements.define('toggle-switch', CSSToggle);

// https://medium.com/beginners-guide-to-mobile-web-development/super-and-extends-in-javascript-es6-understanding-the-tough-parts-6120372d3420



class DropCell extends HTMLTableCellElement {
  constructor() {
    super();
    this.classList.add("drop", "cell");
    replaceEvent(this, "onclick", this, Click.cell);
  }
  get id() { return `Row "${this.parentRow.id}", Column "${this.parentColumn.id}"`; }
  get rowId() { return this.parentRow.id; }
  get colId() { return this.parentColumn.id; }
  get parentRow() { return this.closest("tr"); }
  get parentColumn() {
    let tHead = this.closest("table").tHead;
    let colHead = Array.from(tHead.querySelector("tr").childNodes)
      .filter(node => node.nodeType === 1)[this.cellIndex];
    return colHead;
  }
  // [BEGIN] TO BE DEPRECATED
  isBlocked() {
    console.error("Cell.isBlocked() is deprecated! Use Is.Blocked() instead.");
    return this.classList.contains("block");
  }
  toggleBlockState() {
    console.error("Cell.toggleBlockState() is deprecated! Use Command.ToggleBlock() instead.");
    this.classList.toggle("block");
  }
  block() {
    console.error("Cell.block() is deprecated! Use Effect.Block() instead.");
    this.classList.add("block");
  }
  unblock() {
    console.error("Cell.unblock() is deprecated! Use Effect.Unblock() instead.");
    this.classList.remove("block");
  }
  isOccupied() {
    console.error("Cell.isOccupied() is deprecated! Use Is.Occupied() instead.");
    return this.childNodes.length > 0;
  }
  // [END] TO BE DEPRECATED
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
 */
class RowHeader extends HTMLTableCellElement {
  constructor(newId = null) {
    super();
    if (newId) this.id = newId;
    this.classList.add("mark", "dark", "row-head");
    this.innerHTML += `${this.id}<button class="remove-row edit-mode">−</button>`;
    replaceEvent(this, "onclick", this, Click.rowRemove);
  }
  get id() { return this.getAttribute('id'); }
  set id(newId) { this.setAttribute('id', newId); }
  json() { return {
    element: "row",
    id: this.id,
  }}
}
customElements.define('row-header', RowHeader, {extends: 'th'});

/**
 * A custom TH element at the top of each column.
 */
class ColumnHeader extends HTMLTableCellElement {
  constructor(newId=null, fieldObj={}) {
    super();
    this.fields = fieldObj;
    if (newId) {this.id = newId};
    this.classList.add("mark", "dark", "column-head");
    this.innerHTML += `${this.id}<button class="remove-column edit-mode">−</button>`;
    replaceEvent(this, "onclick", this, Click.columnRemove);
  }
  get id() { return this.getAttribute('id'); }
  set id(newId) { this.setAttribute('id', newId); }
  json() { return {
    element: "column",
    id: this.id,
  }}
}
customElements.define('column-header', ColumnHeader, {extends: 'th'});

class Row extends HTMLTableRowElement {
  constructor(rowId) {
    super();
    this.innerHTML += `<th is="row-header" id="${rowId}"></th>`;
    this.id = rowId;
  }
  get id() { return this.querySelector("th").id; }
  set id(newId) {
    this.querySelector("th").id = newId;
    this.setAttribute("id", newId);
  }
  insertCell(index = -1) {
    dropcell = new DropCell();
  }  // override base class
  deleteCell(index) { console.error("Not implemented") }       // override base class
}
customElements.define('data-row', Row, { extends: 'tr' });

class Grid extends HTMLTableElement {
  constructor() {
    super();
    this.createTHead();
    this.tHead.innerHTML = `
      <tr id="header-row">
        <td class="mark blank">
          Toggle scheduling mode<br />
          <toggle-switch id="edit-switch"></toggle-switch>
        </td>
        <td id="new-column" class="mark blank edit-mode">
          <button class="add-column">+</button>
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
          <button class="add-row">+</button>
        </td>
      </tr>
    `;
    this.footerRow = this.tFoot.querySelector("tr#footer-row");
    replaceEvent(
      this.footerRow.querySelector("button.add-row"), "onclick",
      this.footerRow.querySelector("td.edit-mode"), Click.rowAdd
    );
  }
  getColumnCells(colId) { console.error("Not implemented"); }
  insertRow(index = -1, newId) {
    // create row
    newId = newId ? newId : window.prompt("Enter id for new row", settings.PLACEHOLDER);
    // insert into grid
    this.body.insertBefore(new Row(newId), null);
  }
  insertColumn(index = -1, newId) {
    newId = newId ? newId : window.prompt("Enter id for new column", settings.PLACEHOLDER);
    let th = new ColumnHeader(newId);
    // insert header into header row
    this.headerRow.insertBefore(th, this.headerRow.lastElementChild);
    // add cells for each row
    this.body.childNodes.forEach(
      tr => tr.appendChild(new DropCell(tr.id, newId))
    );
  }
  deleteRow(index = -1) {
    console.error("Grid.deleteRow() is not implemented");
  }
  deleteColumn(index = -1) {
    console.error("Grid.deleteColumn() is not implemented");
  }
}



export { Grid };