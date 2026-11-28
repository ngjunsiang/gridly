/* enable strict mode */
"use strict";

import { settings, label } from '../config.js';

import { replaceEvent, Click, Hover, Toggle, Update } from "../event.js";

import { DataTransfer } from "./File.js";
customElements.define('board-data', DataTransfer);
import { Text } from "./Text.js";
customElements.define('board-help', Text);
import { Grid } from "./Grid.js";
customElements.define('board-grid', Grid, { extends: 'table' });
import { Dock } from "./Dock.js";
customElements.define('board-dock', Dock);
import { Schema } from "./Schema.js";
customElements.define('board-schema', Schema);
import { Constraint } from "./Constraint.js";
customElements.define('board-constraints', Constraint);
import { Card } from "./Card.js";
customElements.define('board-card', Card);

function normalize(elem) {
  // Strip whitespace text nodes
  Array.from(elem.childNodes)
    .filter(node => node.nodeType === 3)  // filter text nodes
    .filter(node => node.nodeValue.trim().length === 0)  // whitespace text
    .forEach(node => node.remove());
  // Normalize child nodes recursively
  Array.from(elem.childNodes)
    .filter(node => node.nodeType === 1)  // filter HTML nodes
    .forEach(node => normalize(node));
}

class Board extends HTMLElement {
  constructor() {
    super();
    this.reset();
  }
  reset() {
    // Abstracting a reset method allows re-initialising the
    // board from loaded data
    this.__activeCard = null;
    this.hoverCell = null;
    this.__attributes = [];
    this.innerHTML = this.template();
    normalize(this);
    // Wire the toolbar mode switch
    this.querySelectorAll(".mode-label").forEach(btn => {
      btn.addEventListener("click", () => this.setMode(btn.dataset.mode));
    });
    // Wire the grid actions bar (+ Row / + Column)
    replaceEvent(
      this.querySelector("button.add-row"), "onclick",
      this.querySelector(".grid-actions"), Click.rowAdd,
    );
    replaceEvent(
      this.querySelector("button.add-column"), "onclick",
      this.querySelector(".grid-actions"), Click.columnAdd,
    );
    // Master Fields view toggle (persisted view preference)
    const fieldsToggle = this.querySelector("#fields-toggle");
    fieldsToggle.addEventListener("change", () => this.toggleFields(fieldsToggle.checked));
    let showFields = false;
    try { showFields = localStorage.getItem("gridly:showFields") === "1"; } catch (error) { /* default off */ }
    fieldsToggle.checked = showFields;
    this.toggleFields(showFields);
    // Clicks that hit nothing else deselect / no-op via Click.bg
    replaceEvent(this.querySelector("#workspace"), "onclick", this, Click.bg);
    // Tell listeners (e.g. the FSM help sync) the board was rebuilt
    this.dispatchEvent(new Event("board-reset"));
    this.setMode(this.dataset.mode ?? "scheduling");
  }
  setMode(mode) {
    if (!["scheduling", "edit"].includes(mode)) { return; }
    this.dataset.mode = mode;
    // Labels are structure: editable only in Edit mode (readOnly +
    // out of the tab order while in Placement)
    this.querySelectorAll("input.head-name, input.card-name, input.attr-name")
      .forEach(input => {
        input.readOnly = (mode !== "edit");
        input.tabIndex = (mode === "edit") ? 0 : -1;
      });
    this.dispatchEvent(Update.mode);
  }
  toggleFields(on) {
    // Master view toggle: show/hide every card's attribute fields
    this.classList.toggle("show-fields", on);
    try {
      localStorage.setItem("gridly:showFields", on ? "1" : "0");
    } catch (error) { /* private mode: view pref just won't persist */ }
  }
  get attributes() { return this.__attributes ?? []; }
  set attributes(list) {
    this.__attributes = Array.isArray(list) ? [...list] : [];
  }
  get activeCard() { return this.__activeCard; }
  set activeCard(card) {
    let style = this.querySelector("style");
    if (card) {
      // Hover feedback only means something when a card is selected.
      // Blue = placeable; orange = occupied, the card there will be
      // replaced (moved to the dock); blocked cells never highlight.
      style.innerHTML = `
        .drop.cell:not(.block):hover {
          outline: 2px solid var(--accent);
          outline-offset: -2px;
          background: var(--accent-soft);
        }
        .drop.cell:not(.block):has(board-card):not(:has(board-card.select)):hover,
        .drop.cell:not(.block):has(board-card):not(:has(board-card.select)):hover board-card {
          background: var(--replace-soft);
        }
        .drop.cell:not(.block):has(board-card):not(:has(board-card.select)):hover {
          outline: 2px dashed var(--replace);
          outline-offset: -2px;
        }
        .drop.cell:not(.block):has(board-card):not(:has(board-card.select)):hover board-card {
          border-color: var(--replace);
          box-shadow: 0 0 0 1px var(--replace);
        }
        .drop.cell:not(.block):has(board-card):not(:has(board-card.select)):hover::after {
          content: "⇄";
          position: absolute;
          top: 2px;
          right: 2px;
          font-size: 10px;
          line-height: 1;
          color: #fff;
          background: var(--replace);
          border-radius: 999px;
          padding: 2px 5px;
          font-weight: 700;
        }
      `;
    } else {
      style.innerHTML = "";
    }
    this.__activeCard = card;
  }
  get rows() {
    return Array.from(this.querySelectorAll("tbody tr")).map(tr => tr.id);
  }
  get columns() {
    return Array.from(this.querySelectorAll("thead th.column-head"))
      .map(th => th.id);
  }
  get cards() {
    return Array.from(this.querySelectorAll(".card"));
  }

  template(){ return `
    <style></style>
    <header id="toolbar">
      <span id="app-title">gridly</span>
      <nav id="mode-switch" class="mode-toggle" aria-label="Mode"
        title="Placement: put cards on the grid. Edit: add or rename rows, columns, cards, and attributes.">
        <button type="button" class="mode-label" data-mode="edit"
          title="Add, rename, or remove rows, columns, cards, and attributes">Edit</button>
        <span class="mode-knob" aria-hidden="true"></span>
        <button type="button" class="mode-label" data-mode="scheduling"
          title="Place cards on the grid (drag & drop, or click card then cell)">Placement</button>
      </nav>
      <label class="fields-toggle" title="Show card attribute fields on all cards">
        <input type="checkbox" id="fields-toggle" /> Fields
      </label>
      <board-data></board-data>
    </header>
    <div id="workspace">
      <div id="dock-column">
        <board-dock></board-dock>
      </div>
      <div id="grid-frame">
        <table is="board-grid">
        </table>
        <div class="grid-actions edit-mode">
          <button type="button" class="add-row" title="Add a row">+ Row</button>
          <button type="button" class="add-column" title="Add a column">+ Column</button>
        </div>
      </div>
      <aside id="side-panel">
        <board-schema></board-schema>
        <board-constraints></board-constraints>
      </aside>
      <div id="obj_new" style="height: 1px; width: 1px;"></div>
    </div>
    <board-help></board-help>
  `}
}



export { Board }
