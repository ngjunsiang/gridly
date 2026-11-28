/* enable strict mode */
"use strict";

import { replaceEvent, Click, Hover, Toggle } from "../event.js";

import { EditableText, FieldList } from "./Text.js";  // <input is="editable-text">, <details is="field-list">

class Card extends HTMLElement {
  constructor(id, fieldObj=[]) {
    super();
    this.innerHTML = `
    <input is="editable-text" style="width: 80px;" />
    <button type="button" class="remove-card edit-mode">−</button>
    <details is="field-list"></details>
    `;
    this.id = id;
    Array.from(fieldObj).forEach(field => {
      this.fieldList.add(field.label, field.value)
    });
    this.fields = fieldObj;
    this.classList.add("card", "green");
    replaceEvent(this, "onclick", this, Click.card);
    replaceEvent(
      this.querySelector("button.remove-card"), "onclick",
      this, Click.cardRemove,
    );
  }
  get fieldList() {
    return this.querySelector('details[is="field-list"]');
  }
  get id() { return this.getAttribute("id"); }
  set id(newId) {
    this.setAttribute("id", newId);
    this.querySelector("input").value = newId;
  }
  get parentDrop() { return this.closest(".drop"); };
  // select() { console.error("Deprecated"); this.classList.add('select'); }
  // unselect() { console.error("Deprecated"); this.classList.remove('select'); }
  json() { return {
    element: "card",
    id: this.id,
    fields: this.fieldList.json(),
    in: this.parentDrop.json(),
  }}
}

export { Card };