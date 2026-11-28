/* enable strict mode */
"use strict";

import { replaceEvent, Click, Toggle, Update } from "../event.js";

import { EditableText, FieldList } from "./Text.js";  // <input is="editable-text">, <details is="field-list">

class Card extends HTMLElement {
  constructor(id) {
    super();
    this.innerHTML = `
    <input is="editable-text" class="card-name" style="width: 80px;" />
    <button type="button" class="remove-card edit-mode">−</button>
    <details is="field-list"></details>
    `;
    this.id = id;
    this.classList.add("card", "green");
    // Click routing: a placed card normally handles its own click
    // (select), but when a DIFFERENT card is selected, the click
    // should fall through to the cell so it can place/swap the
    // selected card. See state.js IdleModeCardSelected.Click.cell.
    this.onclick = (event) => {
      const board = this.closest("board-app");
      const selected = board && board.activeCard;
      const parentDrop = this.parentDrop;
      const inCell = parentDrop && parentDrop.classList.contains("cell");
      if (selected && selected !== this && inCell) {
        return;  // let the click bubble to the cell
      }
      event.stopPropagation();
      this.dispatchEvent(Click.card);
    };
    replaceEvent(
      this.querySelector("button.remove-card"), "onclick",
      this, Click.cardRemove,
    );
    // Rename support: the name input edits the card id
    this.querySelector("input.card-name").addEventListener(
      "change", () => this.dispatchEvent(Update.label),
    );
  }
  get fieldList() {
    return this.querySelector('details[is="field-list"]');
  }
  get id() { return this.getAttribute("id"); }
  set id(newId) {
    this.setAttribute("id", newId);
    const input = this.querySelector("input.card-name");
    if (input) { input.value = newId; }
  }
  get parentDrop() { return this.closest(".drop"); };
  json() { return {
    id: this.id,
    fields: this.fieldList.json(),
    in: this.parentDrop.json(),
  }}
}

export { Card };
