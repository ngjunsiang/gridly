/* enable strict mode */
"use strict";

/**
 * Contains events that can be dispatched.
 */

function makeEvent(name) {
  return new Event(
    name, { bubbles: true }
  );
}

/**
 * Replaces the original DOM events with custom events
 *
 * Arguments
 * - origin
 *   The element that originally emitted the event
 * - suppressedEvent
 *   The DOM event to suppress
 * - target
 *   The element to emit to custom event from
 * - customEvent
 *   The custom event to emit
 * - propagate: true | false(default)
 *   Whether the original event should bubble(propagate) to parent
 *
 * Example
 *   replaceEvent(btnElem, "onclick", aElem, CardClick)
 *   Instead of btnElem emitting an onclick event,
 *   aElem will emit a CardClick event instead.
 */
function replaceEvent(origin, suppressedEvent, target, customEvent, propagate=false) {
  origin[suppressedEvent] = (event) => {
    if (!propagate) {event.stopPropagation();}
    target.dispatchEvent(customEvent);
  };
}

const Click = Object.freeze({
  bg: makeEvent("click-bg"),
  dock: makeEvent("click-dock"),
  cell: makeEvent("click-cell"),
  card: makeEvent("click-card"),
  rowAdd: makeEvent("click-row-add"),
  rowRemove: makeEvent("click-row-remove"),
  columnAdd: makeEvent("click-column-add"),
  columnRemove: makeEvent("click-column-remove"),
  cardAdd: makeEvent("click-card-add"),
  cardRemove: makeEvent("click-card-remove"),
  attributeAdd: makeEvent("click-attribute-add"),
  attributeRemove: makeEvent("click-attribute-remove"),
  clearBoard: makeEvent("click-clear-board"),
  importJSON: makeEvent("click-import-json"),
  exportJSON: makeEvent("click-export-json"),
  exportExcel: makeEvent("click-export-excel"),
})

const Hover = Object.freeze({
  dock: makeEvent("hover-dock"),
  cell: makeEvent("hover-cell"),
  card: makeEvent("hover-card"),
})

const Toggle = Object.freeze({
  edit: makeEvent("toggle-edit"),
})

const Update = Object.freeze({
  text: makeEvent("update-text"),           // any text input changed (autosave)
  label: makeEvent("update-label"),         // card / row / column renamed
  attribute: makeEvent("update-attribute"), // schema attribute renamed
})

export { replaceEvent, Click, Hover, Toggle, Update }
