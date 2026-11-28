/* enable strict mode */
"use strict";

import { replaceEvent, Click, Toggle, Update } from "../event.js";

import { EditableText, FieldList } from "./Text.js";  // <input is="editable-text">, <details is="field-list">

class Card extends HTMLElement {
  constructor(id) {
    super();
    this.innerHTML = `
    <input is="editable-text" class="card-name" title="Rename card (Edit mode)" />
    <button type="button" class="remove-card edit-mode" title="Remove this card"><svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M2.5 4.5h11M5.5 4.5v-2h5v2M4 4.5l.7 9h6.6l.7-9M6.5 7v4.5M9.5 7v4.5" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg></button>
    <details is="field-list" open></details>
    `;
    this.id = id;
    this.classList.add("card", "green");
    // Fields visibility is controlled by the toolbar master toggle,
    // not per-card details
    this.fieldList.open = true;
    this.draggable = true;  // HTML5 drag & drop
    this.onclick = (event) => {
      const board = this.closest("board-app");
      const selected = board && board.activeCard;
      const parentDrop = this.parentDrop;
      const inCell = parentDrop && parentDrop.classList.contains("cell");
      // A placed card falls clicks through to its cell when a
      // DIFFERENT card is selected (click-to-swap on cells)
      if (selected && selected !== this && inCell) {
        return;  // let the click bubble to the cell
      }
      event.stopPropagation();
      this.dispatchEvent(Click.card);
    };
    this.ondragstart = (event) => {
      const board = this.closest("board-app");
      // Dragging always targets the dragged card: select it first
      // (so constraints highlight) unless it already is selected
      if (board && board.activeCard !== this) {
        this.dispatchEvent(Click.card);
      }
      event.dataTransfer.setData("text/plain", this.id);
      event.dataTransfer.effectAllowed = "move";
      this.classList.add("dragging");
    };
    this.ondragend = () => this.classList.remove("dragging");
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
