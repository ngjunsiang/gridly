/* enable strict mode */
"use strict";

import { replaceEvent, Click, Hover, Toggle } from "../event.js";

import { Card } from "./Card.js";

class Dock extends HTMLElement {
  constructor() {
    super();
    this.classList.add("drop", "dock");
    this.innerHTML = this.template();

    let dock = this;
    let btn = this.querySelector("button");
    replaceEvent(btn, "onclick", this, Click.cardAdd);
    replaceEvent(this, "onclick", this, Click.dock);
  }
  get id() { return "dock"; }
  insertCard(newId) { this.adopt(new Card(newId)); }
  adopt(newCard) {
    let dock = this.querySelector("#dock-scroll");
    let cards = Array.from(dock.childNodes)
    .filter(child => (child.nodeType === 1));
    let i = cards.findIndex(card => (newCard.id < card.id));
    dock.insertBefore(newCard, cards[i]);
    // TODO: animated version - insert card at top, sink down to position
  }
  json() { return {
    element: "dock",
  }}
  template() { return `
    <div id="dock-scroll"></div>
    <div id="dock-footer">
      <div class="center">
        <button type="button" class="edit-mode">+</button>
      </div>
    </div>
  `}
}



export { Dock };