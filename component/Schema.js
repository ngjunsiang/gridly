/* enable strict mode */
"use strict";

import { replaceEvent, Click, Update } from "../event.js";

/**
 * Board-level attribute schema editor (edit mode).
 * The board holds an ordered list of attribute labels; every card
 * renders one field per label (see FieldList in Text.js).
 */
class Schema extends HTMLElement {
  constructor() {
    super();
    this.classList.add("schema");
    this.innerHTML = `
      <h3 title="Every card gets a field for each attribute">Attributes</h3>
      <div class="schema-list"></div>
      <button type="button" class="add-attribute edit-mode" title="Add an attribute">+ Attribute</button>
    `;
    replaceEvent(
      this.querySelector("button.add-attribute"), "onclick",
      this, Click.attributeAdd,
    );
    this.update();
  }
  update() {
    const board = this.closest("board-app");
    const attributes = (board && board.attributes) || [];
    const list = this.querySelector(".schema-list");
    list.innerHTML = "";
    attributes.forEach(attribute => {
      const row = document.createElement("div");
      row.className = "schema-row";
      row.dataset.label = attribute;  // old label, read by the rename handler
      row.innerHTML = `
        <input is="editable-text" class="attr-name" title="Rename attribute" />
        <button type="button" class="remove-attribute edit-mode" title="Remove attribute">−</button>
      `;
      const input = row.querySelector("input.attr-name");
      input.value = attribute;
      input.addEventListener("change", () => row.dispatchEvent(Update.attribute));
      replaceEvent(
        row.querySelector("button.remove-attribute"), "onclick",
        row, Click.attributeRemove,
      );
      list.appendChild(row);
    });
  }
}

export { Schema };
