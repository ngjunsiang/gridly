/* enable strict mode */
"use strict";

import { settings, label } from '../config.js';

import { replaceEvent, Click, Hover, Toggle } from "../event.js";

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
    // Clicks that hit nothing else deselect / no-op via Click.bg
    replaceEvent(this.querySelector("#drag-outside"), "onclick", this, Click.bg);
    // Tell listeners (e.g. the FSM help sync) the board was rebuilt
    this.dispatchEvent(new Event("board-reset"));
  }
  get attributes() { return this.__attributes ?? []; }
  set attributes(list) {
    this.__attributes = Array.isArray(list) ? [...list] : [];
  }
  get activeCard() { return this.__activeCard; }
  set activeCard(card) {
    let style = this.querySelector("style");
    if (card) {
      style.innerHTML = ":not(.block).drop:hover {background-color: blue;}";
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
    <board-data></board-data>
    <board-help></board-help>
    <div id="drag-outside">
      <board-dock></board-dock>

      <div id="grid-frame">
        <table is="board-grid">
        </table>
      </div>

      <div id="obj_new" style="height: 1px; width: 1px;"></div>
    </div>

    <board-schema></board-schema>
    <board-constraints></board-constraints>
  `}
}



export { Board }
