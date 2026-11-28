/* enable strict mode */
"use strict";

import { replaceEvent, Click, Hover, Toggle } from "../event.js";

class ImportData extends HTMLElement {
  constructor() {
    super();
    this.innerHTML = `
      <div>
        <label for="import-data">${this.label}</label>
        <input id="import-data" type="file" accept=".json" />
      </div>
    `;
    let input = this.querySelector("input");
    input.style.opacity = 0;
  }
  get id() { return this.getAttribute('id') }
  get label() { return this.getAttribute('label') }
  set label(value) { this.setAttribute('label', value); }
  registerEvent(event) {
    let input = this.querySelector("input");
    let elem = this;
    input.addEventListener('change', () => elem.dispatchEvent(event));
  }
}
customElements.define('import-data', ImportData);

class ExportData extends HTMLElement {
  constructor() {
    super();
    this.innerHTML = this.template();
    this.normalize();
  }
  get id() { return this.getAttribute('id') }
  get label() { return this.getAttribute('label') }
  registerEvent(event) {
    let btn = this.querySelector("button");
    let a = this.querySelector("a.export-data");
    btn.onclick = () => a.dispatchEvent(event);
  }
  template() { return `
    <a class="export-data">
      <button type="button">${this.label}</button>
    </a>
  `}
}
customElements.define('export-data', ExportData);

class DataTransfer extends HTMLElement {
  constructor() {
    super();
    this.innerHTML = `
      <div id="import-export">
        <import-data id="import-json" label="Import" title="Load a board from a JSON file"></import-data>
        <export-data id="export-json" label="Save JSON" title="Download the board as a JSON file"></export-data>
        <export-data id="export-excel" label="Excel" title="Download the board as an Excel file (grid + cards)"></export-data>
        <button type="button" id="clear-board" class="edit-mode" title="Remove everything and start over">Clear</button>
      </div>
    `;
    this.querySelector("#import-json").registerEvent(Click.importJSON);
    this.querySelector("#export-json").registerEvent(Click.exportJSON);
    this.querySelector("#export-excel").registerEvent(Click.exportExcel);
    replaceEvent(
      this.querySelector("button#clear-board"), "onclick",
      this, Click.clearBoard,
    );
  }
}



export { DataTransfer };