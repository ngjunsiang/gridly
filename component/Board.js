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
    this.querySelectorAll(".mode-btn").forEach(btn => {
      btn.addEventListener("click", () => this.setMode(btn.dataset.mode));
    });
    // Clicks that hit nothing else deselect / no-op via Click.bg
    replaceEvent(this.querySelector("#workspace"), "onclick", this, Click.bg);
    // Tell listeners (e.g. the FSM help sync) the board was rebuilt
    this.dispatchEvent(new Event("board-reset"));
    this.setMode(this.dataset.mode ?? "scheduling");
  }
  setMode(mode) {
    if (!["scheduling", "edit"].includes(mode)) { return; }
    this.dataset.mode = mode;
    this.querySelectorAll(".mode-btn").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.mode === mode);
    });
    this.dispatchEvent(Update.mode);
  }
  get attributes() { return this.__attributes ?? []; }
  set attributes(list) {
    this.__attributes = Array.isArray(list) ? [...list] : [];
  }
  get activeCard() { return this.__activeCard; }
  set activeCard(card) {
    let style = this.querySelector("style");
    if (card) {
      style.innerHTML = ".drop.cell:not(.block):hover {outline: 2px solid #2196f3; outline-offset: -2px;}";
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
      <nav id="mode-switch" class="segmented" title="What do you want to do?">
        <button type="button" class="mode-btn" data-mode="scheduling"
          title="Place cards on the grid (drag & drop, or click card then cell)">
          Schedule
        </button>
        <button type="button" class="mode-btn" data-mode="edit"
          title="Add, rename, or remove rows, columns, cards, and attributes">
          Edit board
        </button>
      </nav>
      <board-data></board-data>
    </header>
    <board-help></board-help>
    <div id="workspace">
      <div id="dock-column">
        <board-dock></board-dock>
      </div>
      <div id="grid-frame">
        <table is="board-grid">
        </table>
      </div>
      <aside id="side-panel">
        <board-schema></board-schema>
        <board-constraints></board-constraints>
      </aside>
      <div id="obj_new" style="height: 1px; width: 1px;"></div>
    </div>
  `}
}



export { Board }
