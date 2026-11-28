/* enable strict mode */
"use strict";

import { replaceEvent, Click, Hover, Toggle } from "../event.js";

class CSSToggle extends HTMLElement {
  constructor() {
    super();
    // let shadowRoot = this.attachShadow({mode: "open"});
    // shadowRoot.innerHTML = this.css();
    // shadowRoot.normalize();
    this.innerHTML = this.css() + this.template();
    this.normalize();
    replaceEvent(this, "onchange", this, Toggle.edit);
  }
  normalize() {
    Array.from(this.childNodes)
      .filter(node => node.nodeType === 3)  // filter text nodes
      .filter(node => node.nodeValue.trim().length === 0)  // whitespace text
      .forEach(node => node.remove());
  }
  css() { return `<style>
    .switch {
      position: relative;
      display: inline-block;
      width: 60px;
      height: 34px;
    }
    .switch input {
      opacity: 0;
      width: 0;
      height: 0;
    }
    .slider {
      position: absolute;
      cursor: pointer;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background-color: #ccc;
      -webkit-transition: .4s;
      transition: .4s;
    }
    .slider:before {
      position: absolute;
      content: "";
      height: 26px;
      width: 26px;
      left: 4px;
      bottom: 4px;
      background-color: white;
      -webkit-transition: .4s;
      transition: .4s;
    }
    input:checked + .slider {
      background-color: #2196F3;
    }
    input:focus + .slider {
      box-shadow: 0 0 1px #2196F3;
    }
    input:checked + .slider:before {
      -webkit-transform: translateX(26px);
      -ms-transform: translateX(26px);
      transform: translateX(26px);
    }
    .slider.round {
      border-radius: 34px;
    }
    .slider.round:before {
      border-radius: 50%;
    }
  </style>`}
  template() { return `
    <label class="switch">
      <input type="checkbox" />
      <span class="slider round"></span>
    </label>
  `}
}


// function makeToggle() {
//   // refactor to component
//   let toggle = document.createElement("LABEL");
//   toggle.id = "edit-mode";
//   toggle.classList.add("switch");
//   toggle.appendChild(
//     (function() {
//       let input = document.createElement("INPUT");
//       input.type = "checkbox";
//       return input;
//     })()
//   );
//   toggle.appendChild(
//     (function() {
//       let span = document.createElement("SPAN");
//       span.classList.add("slider", "round");
//       return span;
//     })()
//   );
//   toggle.onchange = () => toggle.dispatchEvent(Toggle.edit);
//   return toggle;
// }

export { CSSToggle };