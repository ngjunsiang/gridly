/* enable strict mode */
"use strict";

/**
 * In-page dialog replacing window.prompt/window.alert: keeps the
 * JS thread free (E2E-testable) and matches the app's visual language.
 *
 * API (via the element):
 *   prompt({ title, message, value, ok }) -> Promise<string|null>
 *       resolves the trimmed input value, or null on cancel/empty
 *   alert(message)                        -> Promise<void>
 */
class BoardDialog extends HTMLElement {
  constructor() {
    super();
    this.innerHTML = `
      <div class="dialog-backdrop hidden">
        <div class="dialog-panel" role="dialog" aria-modal="true">
          <h3 class="dialog-title"></h3>
          <p class="dialog-message"></p>
          <input is="editable-text" class="dialog-input" />
          <div class="dialog-actions">
            <button type="button" class="dialog-cancel">Cancel</button>
            <button type="button" class="dialog-ok">OK</button>
          </div>
        </div>
      </div>
    `;
    this._resolve = null;
    this.querySelector(".dialog-ok").onclick = () => this._close(true);
    this.querySelector(".dialog-cancel").onclick = () => this._close(false);
    this.querySelector(".dialog-input").addEventListener("keydown", (e) => {
      if (e.key === "Enter") { this._close(true); }
    });
    this.onkeydown = (e) => {
      if (e.key === "Escape") { this._close(false); }
    };
  }
  /**
   * value !== null → prompt mode (input + Cancel);
   * value === null → alert mode (message + OK only).
   */
  _open({ title = "", message = "", value = null, ok = "OK" }) {
    this.querySelector(".dialog-title").textContent = title;
    this.querySelector(".dialog-message").textContent = message;
    const input = this.querySelector("input.dialog-input");
    const isPrompt = value !== null;
    input.classList.toggle("hidden", !isPrompt);
    if (isPrompt) { input.value = value; }
    this.querySelector(".dialog-cancel").classList.toggle("hidden", !isPrompt);
    this.querySelector(".dialog-backdrop").classList.remove("hidden");
    (isPrompt ? input : this.querySelector(".dialog-ok")).focus();
    return new Promise(resolve => { this._resolve = resolve; });
  }
  _close(ok) {
    if (!this._resolve) { return; }
    const isPrompt = !this.querySelector("input.dialog-input").classList.contains("hidden");
    const value = (ok && isPrompt)
      ? this.querySelector("input.dialog-input").value.trim()
      : null;
    this.querySelector(".dialog-backdrop").classList.add("hidden");
    const resolve = this._resolve;
    this._resolve = null;
    resolve(value);
  }
  prompt(opts) { return this._open({ ...opts, value: opts.value ?? "" }); }
  alert(message) { return this._open({ message, value: null }); }
}

export { BoardDialog };
