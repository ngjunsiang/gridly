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
  template(contents) {
    return `<div id="user-help">${contents}</div>`;
  }
}

class Field extends HTMLElement {
  constructor(label, value) {
    super();
    // this.attachShadow({mode: open});
    // this.shadowRoot.innerHTML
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

class FieldList extends HTMLDetailsElement {
  constructor(fieldArray=[]) {
    super();
    this.innerHTML += `<style>${this.css()}</style>`;
    this.innerHTML += `<summary>Fields</summary>`;
    fieldArray.forEach(fieldName => this.add(fieldName));

    // EXPERIMENTAL
    this.addEventListener(
      "update-text",
      (event) => console.log(event),
    )
  }
  css() { return 'editable-field { display: block; }'; }
  add(fieldName, fieldValue, optObj={}) {
    // Future work: use optObj to set options e.g. type
    this.appendChild(new Field(fieldName, fieldValue));
  }
  json() {
    return Array.from(this.childNodes).forEach(
      fieldNode => fieldNode.json()
    );
  }
}
customElements.define('field-list', FieldList, {extends: "details"});



export { EditableText, Text, Field, FieldList };