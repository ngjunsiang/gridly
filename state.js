/* enable strict mode */
"use strict";

import { Click, Toggle, Update } from "./event.js";

import { settings, helpContents } from './config.js';

import {
  initIs, initEffect, initComponent, initLookup, initCommand,
  exportBoardJSON, importBoardJSON, initAutosave,
} from './command.js';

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
 * - a transition() method to change the machine's state.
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
    context.__state = this;  // current state, for reset sync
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

  // Renaming cards, rows, and columns works in any mode
  const wireRenameHandlers = (state) => {
    state.setEventHandler(Update.label, (event) => {
      const target = event.target;
      if (elemIs.Card(target)) { cmd.RenameCard(target); }
      else if (elemIs.RowHead(target)) { cmd.RenameRow(target); }
      else if (elemIs.ColHead(target)) { cmd.RenameColumn(target); }
      return state;
    });
  };
  [IdleMode, IdleModeCardSelected, EditMode, EditModeCardSelected]
    .forEach(wireRenameHandlers);

  // Handlers shared by both edit-mode states
  const wireEditHandlers = (state) => {
    state.setEventHandler(Click.rowAdd,
      (event) => {
        cmd.AddRow();
        return state;
      },
    );
    state.setEventHandler(Click.rowRemove,
      (event) => {
        assert(elemIs.RowHead, event.target);
        cmd.RemoveRow(event.target);
        return state;
      },
    );
    state.setEventHandler(Click.columnAdd,
      (event) => {
        cmd.AddColumn();
        return state;
      },
    );
    state.setEventHandler(Click.columnRemove,
      (event) => {
        assert(elemIs.ColHead, event.target);
        cmd.RemoveColumn(event.target);
        return state;
      },
    );
    state.setEventHandler(Click.cardAdd,
      (event) => {
        cmd.AddCard();
        return state;
      },
    );
    state.setEventHandler(Click.cardRemove,
      (event) => {
        assert(elemIs.Card, event.target);
        if (lookup.ActiveCard() === event.target) { cmd.SelectCard(null); }
        cmd.RemoveCard(event.target);
        return state;
      },
    );
    state.setEventHandler(Click.attributeAdd,
      (event) => {
        cmd.AddAttribute();
        return state;
      },
    );
    state.setEventHandler(Click.attributeRemove,
      (event) => {
        cmd.RemoveAttribute(event.target.dataset.label);
        return state;
      },
    );
    state.setEventHandler(Update.attribute,
      (event) => {
        const row = event.target;
        cmd.RenameAttribute(row.dataset.label, row.querySelector("input").value);
        return state;
      },
    );
    state.setEventHandler(Click.clearBoard,
      (event) => {
        cmd.ClearBoard();
        return state;
      },
    );
    state.setEventHandler(Click.importJSON,
      (event) => {
        let input = event.target.querySelector("input");
        if (input.files.length === 0) {
          alert("No JSON file uploaded");
          return state;
        }
        input.files[0].text().then(text => {
          let json;
          try {
            json = JSON.parse(text);
          } catch (error) {
            alert(`Could not parse JSON file: ${error.message}`);
            return;
          }
          console.log(`Importing data from JSON file ...`);
          importBoardJSON(context, json);
        });
        return state;
      },
    );
    state.setEventHandler(Click.exportJSON,
      (event) => {
        let a = event.target;  // <a> element
        let data = JSON.stringify(exportBoardJSON(context));
        let file = new Blob([data], {type: "application/json"});
        a.href = URL.createObjectURL(file);
        a.download = "gridly-board.json";
        // a element seems to have default click action, no need to call a.click()
        return state;
      },
    );
    state.setEventHandler(Click.exportExcel,
      (event) => {
        // See https://github.com/SheetJS/sheetjs
        let { grid, cards } = cmd.ExportExcel();
        let workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(grid), "Grid");
        XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(cards), "Cards");
        XLSX.writeFile(workbook, "gridly-board.xlsx");
        return state;
      },
    );
  };
  wireEditHandlers(EditMode);
  wireEditHandlers(EditModeCardSelected);

  // IDLE MODE (scheduling)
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
      assert(elemIs.Cell, event.target);
      let cell = event.target;
      let activeCard = lookup.ActiveCard();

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
  IdleModeCardSelected.setEventHandler(Toggle.edit,
    (event) => {
      lookup.EditElements().forEach(effect.Unhide);
      return EditModeCardSelected;  // nextState
    },
  );

  // EDIT MODE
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

  // EDIT MODE, CARD SELECTED
  EditModeCardSelected.setEventHandler(Toggle.edit,
    (event) => {
      lookup.EditElements().forEach(effect.Hide);
      return IdleModeCardSelected;  // nextState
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
      assert(elemIs.Cell, event.target);
      let card = lookup.ActiveCard();
      // User should not be able to block a cell when card is in it
      if (card.parentDrop !== event.target) {
        cmd.ToggleConstraint({card: card, cell: event.target});
      }
      return EditModeCardSelected;  // nextState
    },
  );
  EditModeCardSelected.setEventHandler(Click.bg,
    (event) => {
      cmd.SelectCard(null);
      return EditMode;  // nextState
    },
  );
  EditModeCardSelected.setEventHandler(Click.dock,
    (event) => {
      cmd.SelectCard(null);
      return EditMode;  // nextState
    },
  );

  initAutosave(context);

  // Board resets (import / clear) rebuild the help element;
  // re-sync it with the current state's help contents.
  context.addEventListener("board-reset", () => {
    const freshComponent = initComponent(context);
    const help = freshComponent.Help();
    if (help && context.__state) {
      help.update(helpContents[context.__state.name]);
    }
  });

  INITSTATE.receive(context);
  return INITSTATE;
};
