/* enable strict mode */
"use strict";

import { settings, label } from '../config.js';

import { DataTransfer } from "./File.js";
customElements.define('puzzle-data', DataTransfer);
import { Text } from "./Text.js";
customElements.define('puzzle-help', Text);
import { Grid } from "./Grid.js";
customElements.define('puzzle-grid', Grid, { extends: 'table' });
import { Dock } from "./Dock.js";
customElements.define('puzzle-dock', Dock);
import { Constraint } from "./Constraint.js";
customElements.define('puzzle-constraint', Constraint);
import { Card } from "./Card.js";
customElements.define('puzzle-card', Card);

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

class Puzzle extends HTMLElement {
  constructor() {
    super();
    this.reset();
  }
  reset() {
    // Abstracting a reset method allows re-initialising the
    // puzzle from loaded data
    this.__activeCard = null;
    this.hoverCell = null;
    this.rowCount = 0;
    this.columnCount = 0;
    this.cardCount = 0;
    this.innerHTML = this.template();
    normalize(this);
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
    return Array.from(this.querySelectorAll("tbody").childNodes)
    .map(tr => tr.id);
  }
  get columns() {
    return Array.from(this.querySelectorAll("thead th"))
    .map(th => th.id);
  }
  get cards() {
    return Array.from(this.querySelectorAll());
  }

  template(){ return `
    <style></style>
    <puzzle-data></puzzle-data>
    <puzzle-help></puzzle-help>
    <div id="drag-outside">
      <puzzle-dock></puzzle-dock>
      
      <div id="grid-frame">
        <table is="puzzle-grid">
        </table>
      </div>

      <div id="obj_new" style="height: 1px; width: 1px;"></div>
    </div>

    <puzzle-constraint></puzzle-constraint>
  `}
}



export { Puzzle }