/* enable strict mode */
"use strict";

import { Click, Hover, Toggle } from "./event.js";

import { settings, helpContents } from './config.js';

import { initIs, initEffect, initComponent, initLookup, initCommand } from './command.js';

// Assert that callback returns true when called with elem
function assert(callback, elem) {
  console.assert(callback(elem), `${callback.name}(${elem.id}) is false`);
}

function logEvent(thisState, event, nextState) {
  function format(targetstr='') {
    return `[${thisState.name}]: <${event.type}> target (${targetstr}) --> [${nextState.name}]`
  }
  // LOGGING
  const elemIs = initIs();
  let target = event.target;
  if (elemIs.Cell(target)) {
    console.log(format(`
      row="${target.rowId}", col="${target.colId}"
    `.trim()));
    // console.log(`[${event.type}] (row="${target.rowId}", col="${target.colId}")`);
  }
  else if (target.id) {
    console.log(format(`${target.id}`));
  }
}

/**
 * Implements a finite state machine.
 * Each state must be instantiated from State.
 * Each state has:
 * - an event map that defines handlers to be used for various events.
 *   keys are events, while values are handlers.
 * - a standard handler that handles events according to an event map.
 * - methods to set or delete handlers from the event map.
 * - a transition() method to change the machine’s state.
 * - a receive() method used when the machine enters that state.
 */
function registerStateHandlers(element, callback, eventNames) {
  // adds callback as event handler to element
  // for each eventName in eventNames.
  // eventNames are the string values from event.type.
  eventNames.forEach(
    (eventName) => element.addEventListener(eventName, callback),
  );
}

function unregisterStateHandlers(element, callback, eventNames) {
  // removes callback event handler from element
  // for each eventName in eventNames.
  // eventNames are the string values from event.type.
  eventNames.forEach(
    (eventName) => element.removeEventListener(eventName, callback),
  );
}

// STATE CLASS DEFINITION
 /**
  * Base class for state
  * 
  * Each state is instantiated with the following methods:
  *
  * - handleEvent(event)
  *   This wrapper method checks in this.eventMap for an
  *   appropriate handler, and executes it by passing the event.
  *
  * - setEventHandler(event, handler)
  *   Assigns handler to handle all occurrences of event while
  *   in this state.
  *
  * - delEventHandler(event)
  *   Remove the set handler for the event.
  *
  * - transition(nextState, context)
  *   function called to transition to nextState.
      nextState.receive() is called to hand context over.
      calls onExit().
  *
  * - receive(context)
  *   function that receives context from previous state.
  *   calls onEnter().
  */
function State(stateName) {
  this.name = stateName;
  this.context = undefined;  // needed for root element reference
  this.eventMap = new Map();

  this.handleEvent = (event) => {
    if (this.eventMap.has(event.type)) {
      // event handler must return nextState
      let eventHandler = this.eventMap.get(event.type)
      let nextState = eventHandler(event);

      logEvent(this, event, nextState);

      this.transition(nextState, this.context);
    };
  },
  this.setEventHandler = (event, handler) => {
    this.eventMap.set(event.type, handler);
  };
  this.delEventHandler = (event) => {
    this.eventMap.delete(event.type);
  };
  this.transition = (nextState, context) => {
    try {
      unregisterStateHandlers(
        context,
        this.handleEvent,
        Array.from(this.eventMap.keys()),
      );
    } catch (error) {console.log(error);}
    // nextState.beforeReceive();
    nextState.receive(context);
  };
  this.receive = (context) => {
    // console.log(`[StateMachine] Entering ${this.name}`);
    this.context = context;
    try {
      registerStateHandlers(
        context,
        this.handleEvent,
        Array.from(this.eventMap.keys()),
      );
    } catch (error) { console.log(error); }
    this.afterReceive();
  };
  this.afterReceive = () => {
    const component = initComponent(this.context);
    component.Help().update(helpContents[this.name]);
  }
};

// STATES
const IdleMode = new State("IdleMode");
const EditMode = new State("EditMode");
const IdleModeCardSelected = new State("IdleModeCardSelected");
const EditModeCardSelected = new State("EditModeCardSelected");

const INITSTATE = EditMode;

export const initStateMachine = (context) => {
  // HELPERS
  const elemIs = initIs();
  const effect = initEffect();
  const component = initComponent(context);
  const lookup = initLookup(component, context);
  const cmd = initCommand(context);

  // WIRING
  IdleMode.setEventHandler(Click.card,
    (event) => {
      assert(elemIs.Card, event.target);
      cmd.SelectCard(event.target);
      return IdleModeCardSelected;  // nextState
    },
  );
  IdleMode.setEventHandler(Toggle.edit,
    (event) => {
      lookup.EditElements().forEach(effect.Unhide);
      return EditMode;  // nextState
    },
  );
  IdleModeCardSelected.setEventHandler(Click.card,
    (event) => {
      assert(elemIs.Card, event.target);

      if (event.target === lookup.ActiveCard()) {
        // Clicked card is the active card; deselect it
        cmd.SelectCard(null);
        return IdleMode;   // nextState
      } else {
        cmd.SelectCard(event.target);
        return IdleModeCardSelected;  // nextState
      }
    },
  );
  IdleModeCardSelected.setEventHandler(Click.cell,
    (event) => {
      // event.preventDefault();
      assert(elemIs.Cell, event.target);
      let cell = event.target;
      let activeCard = lookup.ActiveCard();

      // If card is in a cell, cell event may fire when card is clicked
      // If this happens, do nothing and save CPU cycles
      // if (card.parentDrop === cell) { return IdleModeCardSelected; }
      // ^^^ This should no longer be happening
      // since event propagation is prevented

      if (elemIs.Blocked(event.target)) {
        // Do nothing
        return IdleModeCardSelected;  // nextState
      }
      
      if (elemIs.Occupied(event.target)) {
        cmd.EmptyCell(event.target);
      }

      cmd.MoveCard(activeCard, event.target);
      cmd.SelectCard(null);
      return IdleMode; // nextState
    },
  );
  IdleModeCardSelected.setEventHandler(Click.dock,
    (event) => {
      let activeCard = lookup.ActiveCard();
      let dock = component.Dock();

      // If card is already in dock, ignore
      if (activeCard.parentDrop === dock) {
        return IdleModeCardSelected;  // nextState
      }
      cmd.MoveCard(activeCard, dock);
      cmd.SelectCard(null);
      return IdleMode;  // nextState
    },
  );
  IdleModeCardSelected.setEventHandler(Click.bg,
    (event) => {
      // Deselect any active cards
      cmd.SelectCard(null);
      return IdleMode;  // nextState
    },
  );
  IdleModeCardSelected.setEventHandler(Hover.cell,
    (event) => {
      // Data updates
      // let card = lookup.ActiveCard();
      // let prevCell = context.hoverCell;
      // let thisCell = Cell(context, event.target.dataset.row, event.target.dataset.column);
      // context.hoverCell = thisCell;

      // Style updates
      // if (thisCell.isBlocking(card.id)) { void(0); }
      // else if (thisCell.id !== prevCell.id) { thisCell._style("hover"); }
      // prevCell._destyle("hover");
      return IdleModeCardSelected;  // nextState
    },
  );
  IdleModeCardSelected.setEventHandler(Toggle.edit,
    (event) => {
      lookup.EditElements().forEach(effect.Unhide);
      return EditModeCardSelected;  // nextState
    },
  );
  EditMode.setEventHandler(Toggle.edit,
    (event) => {
      lookup.EditElements().forEach(effect.Hide);
      return IdleMode;  // nextState
    },
  );
  EditMode.setEventHandler(Click.card,
    (event) => {
      assert(elemIs.Card, event.target);
      cmd.SelectCard(event.target);
      return EditModeCardSelected;  // nextState
    },
  );
  EditMode.setEventHandler(Click.rowAdd,
    (event) => {
      cmd.AddRow();
      return EditMode;  // nextState
    },
  );
  EditMode.setEventHandler(Click.rowRemove,
    (event) => {
      assert(elemIs.Row, event.target);
      cmd.RemoveRow(event.target);
      return EditMode;  // nextState
    },
  );
  EditMode.setEventHandler(Click.columnAdd,
    (event) => {
      cmd.AddColumn();
      return EditMode;  // nextState
    },
  );
  EditMode.setEventHandler(Click.columnRemove,
    (event) => {
      assert(elemIs.ColHead, event.target);
      cmd.RemoveColumn(event.target);
      return EditMode;  // nextState
    },
  );
  EditMode.setEventHandler(Click.cardAdd,
    (event) => {
      cmd.AddCard();
      return EditMode;  // nextState
    },
  );
  EditMode.setEventHandler(Click.cardRemove,
    (event) => {
      assert(elemIs.Card, event.target);
      cmd.RemoveCard(event.target);
      return EditMode;  // nextState
    },
  );
  EditMode.setEventHandler(Click.importJSON,
    (event) => {
      let app = component.Root();
      let input = event.target.querySelector("input");
      if (input.files.length === 0) {
        alert("No JSON file uploaded");
        return EditMode;  // nextState
      }
      input.files[0].text().then(text => {
        let json = JSON.parse(text);
        console.log(`Placeholder message: resetting app`);
        app.reset();
        console.log(`Importing data from JSON file ...`);
        // context.from_json(json);
        // Cannot use command to import, because commands cannot
        // invoke  other commands
        if (!json) { return; }
        if (json.rows) {
          json.rows.forEach(row => cmd.AddRow(row.id));
        }
        if (json.columns) {
          json.columns.forEach(col => cmd.AddColumn(col.id));
        }
        if (json.cards) {
          json.cards.forEach(card => {
            cmd.AddCard(card.id);
            if (card.in.element === "cell") {
              cmd.MoveCard(
                lookup.CardFromId(card.id),
                lookup.CellFromRowCol(card.in.row, card.in.column),
              );
            }
          })
        }
        if (json.constraints) {
          json.constraints.forEach(constraint => {
            let [ cardJSON, cellJSON ] = constraint;
            cmd.AddConstraint(cardJSON.id, cellJSON.row, cellJSON.column);
          });
        };
      });
      return EditMode;  // nextState
    },
  );
  EditMode.setEventHandler(Click.exportJSON,
    (event) => {
      // See http://www.4codev.com/javascript/download-save-json-content-to-local-file-in-javascript-idpx473668115863369846.html
      let exportData = cmd.ExportJSON();
      let file = new Blob(
        [JSON.stringify(exportData)],
        {type: "application/json"},
      );
      let a = event.target;  // <a> element
      a.href = URL.createObjectURL(file);
      a.download = "export-data.json";
      // a element seems to have default click action, no need to call a.click()
      return EditMode;  // nextState
    },
  );
  EditMode.setEventHandler(Click.exportExcel,
    (event) => {
      // See https://github.com/SheetJS/sheetjs
      // Need data in this format:
      // let json = [
      //   [null,"Room 1","Room 2","Room 3","Room 4","Room 5","Room 6","Room 7","Room 8","Room 9"],
      //   ["Day 1 Slot 1"],
      //   ["Day 1 Slot 2"],
      //   ["Day 1 Slot 3"],
      //   ["Day 1 Slot 4"],
      //   ["Day 1 Slot 5"],
      //   ["Day 2 Slot 1","NY001"],
      //   ["Day 2 Slot 2",null,null,null,null,"NY078"],
      //   ["Day 2 Slot 3"],
      //   ["Day 2 Slot 4"],
      //   ["Day 2 Slot 5","NY067"],
      //   ["Day 3 Slot 1"],
      //   ["Day 3 Slot 2"],
      //   ["Day 3 Slot 3"],
      //   ["Day 3 Slot 4"],
      //   ["Day 3 Slot 5"],
      //   ["Day 4 Slot 1"],
      //   ["Day 4 Slot 2"],
      //   ["Day 4 Slot 3"],
      //   ["Day 4 Slot 4",null,null,null,null,null,null,"NY165"],
      //   ["Day 4 Slot 5"],
      //   ["Day 5 Slot 1"],
      //   ["Day 5 Slot 2"],
      //   ["Day 5 Slot 3"],
      //   ["Day 5 Slot 4"],
      //   ["Day 5 Slot 5"]
      // ];
      let json = cmd.ExportExcel();
      let workbook = XLSX.utils.book_new();
      let sheet = XLSX.utils.aoa_to_sheet(json);
      XLSX.utils.book_append_sheet(workbook, sheet, "Data");
      XLSX.writeFile(workbook, "export-data.xlsx");
      // console.log(workbook);
      return EditMode;  // nextState
    },
  );
  EditModeCardSelected.setEventHandler(Click.card,
    (event) => {
      assert(elemIs.Card, event.target);
      if (event.target === lookup.ActiveCard()) {
        // Clicked card is the active card; deselect it
        cmd.SelectCard(null);
        return EditMode;  // nextState
      } else {
      cmd.SelectCard(event.target);
        return EditModeCardSelected;  // nextState
      }
    },
  );
  EditModeCardSelected.setEventHandler(Click.cell,
    (event) => {
      // event.preventDefault();
      assert(elemIs.Cell, event.target);
      let card = lookup.ActiveCard();
      // User should not be able to block a cell when card is in it
      if (card.parentDrop !== event.target) {
        cmd.ToggleConstraint({card: card, cell: event.target});
      }
      return EditModeCardSelected;  // nextState
    },
  );
  // EditModeCardSelected.setEventHandler(Click.dock,
  //   (event) => {
      // do nothing
  //   },
  // );
  // EditModeCardSelected.setEventHandler(Click.bg,
  //   (event) => {
      // do nothing
  //   },
  // );
  // EditModeCardSelected.setEventHandler(Hover.cell,
  //   (event) => {
  //     // Data updates
  //     let card = lookup.ActiveCard();
  //     let prevCell = context.hoverCell;
  //     let thisCell = Cell(event.target.id);
  //     context.hoverCell = thisCell;

  //     // Style updates
  //     if (thisCell.isBlocking(card.id)) { void(0); }
  //     else if (thisCell.id !== prevCell.id) { thisCell._style("hover"); }
  //     prevCell._destyle("hover");
  //     return EditModeCardSelected;
  //   },
  // );
  EditModeCardSelected.setEventHandler(Click.rowAdd,
    (event) => {
      cmd.AddRow();
      return EditModeCardSelected;  // nextState
    },
  );
  EditModeCardSelected.setEventHandler(Click.rowRemove,
    (event) => {
      assert(elemIs.Row, event.target);
      cmd.RemoveRow(event.target);
      return EditModeCardSelected;  // nextState
    },
  );
  EditModeCardSelected.setEventHandler(Click.columnAdd,
    (event) => {
      cmd.AddColumn();
      return EditModeCardSelected;  // nextState
    },
  );
  EditModeCardSelected.setEventHandler(Click.columnRemove,
    (event) => {
      assert(elemIs.ColHead, event.target);
      cmd.RemoveColumn(eventtarget);
      return EditModeCardSelected;  // nextState
    },
  );
  EditModeCardSelected.setEventHandler(Click.cardAdd,
    (event) => {
      cmd.AddCard();
      return EditModeCardSelected;  // nextState
    },
  );
  EditModeCardSelected.setEventHandler(Click.cardRemove,
    (event) => {
      assert(elemIs.Card, event.target);
      cmd.SelectCard(null);
      cmd.RemoveCard(event.target);
      return EditModeCardSelected;  // nextState
    },
  );
  EditModeCardSelected.setEventHandler(Toggle.edit,
    (event) => {
      lookup.EditElements().forEach(effect.Hide);
      return IdleModeCardSelected;  // nextState
    },
  );



  INITSTATE.receive(context);
  return INITSTATE;
};