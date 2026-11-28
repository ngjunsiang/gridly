/* enable strict mode */
"use strict";

import { replaceEvent, Update } from "../event.js";

class EditableText extends HTMLInputElement {
  constructor() {
    super();
  }
}
customElements.define('editable-text', EditableText, { extends: 'input' });

class Text extends HTMLElement {
  constructor(id) {
    super();
    this.innerHTML = this.template();
  }
  update(textArray=[]) {
    if (typeof(textArray) === "string") { textArray = [textArray]; }
    let contents = textArray.map(text => `<p>${text}</p>`).join('');
    this.querySelector("div#user-help").innerHTML = contents;
  }
  template(contents="") {
    return `<div id="user-help">${contents}</div>`;
  }
}

/**
 * A single labelled text input, used for card attribute values.
 */
class Field extends HTMLElement {
  constructor(label, value) {
    super();
    this.innerHTML = `
    <style>${this.css()}</style>
    <label></label>
    <input is="editable-text" type="text" />`
    this.label = label;
    if (value) this.value = value;
    replaceEvent(
      this, "onchange",
      this, Update.text,
    );
  }
  css() { return ''; }
  get label() { return this.getAttribute("label"); }
  set label(newLabel) {
    this.setAttribute("label", newLabel);
    this.querySelector("label").innerHTML = newLabel;
  }
  get value() { return this.querySelector("input").value; }
  set value(newValue) {
    this.setAttribute("value", newValue);
    this.querySelector("input").value = newValue;
  }
  json() { return {label: this.label, value: this.value}; }
}
customElements.define('editable-field', Field);

/**
 * A card's attribute fields, kept in sync with the board attribute
 * schema. Renders one <editable-field> per schema label; values are
 * preserved across schema rebuilds by matching labels.
 */
class FieldList extends HTMLDetailsElement {
  constructor() {
    super();
    this.innerHTML += `<style>${this.css()}</style>`;
    this.innerHTML += `<summary>Fields</summary>`;
    // Cards created inside a connected board pick up its attribute
    // schema. (Cards built via new Card() are upgraded while still
    // disconnected — command.js applies the schema after docking.)
    const board = this.closest("board-app");
    if (board && board.attributes) { this.setSchema(board.attributes); }
  }
  css() { return 'editable-field { display: block; }'; }
  add(label, value) {
    this.appendChild(new Field(label, value));
  }
  setSchema(labels) {
    // Rebuild the field list in schema order, preserving existing values
    const values = this.json();
    Array.from(this.querySelectorAll("editable-field")).forEach(
      field => field.remove()
    );
    labels.forEach(label => this.add(label, values[label] ?? ""));
  }
  setValues(valuesObj) {
    Object.entries(valuesObj || {}).forEach(([label, value]) => {
      const field = Array.from(this.querySelectorAll("editable-field"))
        .find(field => field.label === label);
      if (field) { field.value = value; }
    });
  }
  json() {
    const result = {};
    Array.from(this.querySelectorAll("editable-field")).forEach(
      field => { result[field.label] = field.value; }
    );
    return result;
  }
}
customElements.define('field-list', FieldList, {extends: "details"});



export { EditableText, Text, Field, FieldList };
