/* enable strict mode */
"use strict";

import { Click, Update } from "./event.js";

import { settings, helpContents } from './config.js';

import {
  IS, initComponent, initLookup, initCommand, initAutosave,
} from './command.js';
import { historyFor, importBoardJSON } from './board-state.js';

// Assert that callback returns true when called with elem
function assert(callback, elem) {
  console.assert(callback(elem), `${callback.name}(${elem.id}) is false`);
}

function logEvent(thisState, event, nextState) {
  function format(targetstr='') {
    return `[${thisState.name}]: <${event.type}> target (${targetstr}) --> [${nextState.name}]`
  }
  // LOGGING
  let target = event.target;
  if (IS.Cell(target)) {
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
      let eventHandler = this.eventMap.get(event.type)
      let nextState = eventHandler(event);

      // Async handlers (e.g. collecting dialog input) return a
      // Promise and transition themselves when they finish; the FSM
      // simply stays put.
      if (!(nextState instanceof State)) { nextState = this; }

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
    // Help re-sync on every transition. The single implementation is
    // installed on the context by initStateMachine (syncHelp) —
    // every help writer routes through it.
    this.context.__syncHelp?.();
  }
};

// STATES
// Scheduling is always available; "edit board" only toggles which
// structural controls are visible (CSS via board[data-mode]).
const Idle = new State("Idle");
const CardSelected = new State("CardSelected");

const INITSTATE = Idle;

const currentMode = (context) => context.dataset?.mode ?? "scheduling";

const currentHelpContents = (context, stateName) => {
  const help = helpContents[currentMode(context)];
  return help ? (help[stateName] ?? help.Idle) : [""];
};

export const initStateMachine = (context) => {
  // HELPERS
  const elemIs = IS;
  const component = initComponent(context);
  const lookup = initLookup(component, context);
  const cmd = initCommand(context);
  const history = historyFor(context);

  const updateHistoryButtons = () => {
    const undoBtn = context.querySelector("button#undo-btn");
    const redoBtn = context.querySelector("button#redo-btn");
    if (undoBtn) { undoBtn.disabled = !history.canUndo(); }
    if (redoBtn) { redoBtn.disabled = !history.canRedo(); }
  };

  /**
   * The single help-bar writer: shows the standard help for the
   * current mode + state. flashHint, the replace-hover restore, the
   * mode-change listener, the board-reset listener and the FSM's own
   * afterReceive all end here, so they can never drift apart.
   */
  const syncHelp = () => {
    const help = component.Help();
    if (help && context.__state) {
      help.update(currentHelpContents(context, context.__state.name));
    }
  };
  context.__syncHelp = syncHelp;

  // Transient hint shown in the help bar (restored automatically).
  // Deferred to a macrotask so the handler's own same-state
  // transition (whose afterReceive rewrites the help bar) completes
  // before the hint lands.
  let hintTimer = null;
  const flashHint = (message) => {
    clearTimeout(hintTimer);
    hintTimer = setTimeout(() => {
      const help = component.Help();
      if (!help) { return; }
      help.update([message]);
      hintTimer = setTimeout(syncHelp, 3000);
    }, 0);
  };

  // WIRING — every handler is registered on both states; behaviour
  // depends on whether a card is selected, not on the state name.
  const wireHandlers = (state) => {

    // --- Card selection -------------------------------------------------
    state.setEventHandler(Click.card,
      (event) => {
        assert(elemIs.Card, event.target);
        if (event.target === lookup.ActiveCard()) {
          cmd.SelectCard(null);
          return Idle;
        }
        cmd.SelectCard(event.target);
        return CardSelected;
      },
    );

    // --- Placement (click; drag-and-drop dispatches the same event) -----
    state.setEventHandler(Click.cell,
      (event) => {
        assert(elemIs.Cell, event.target);
        const cell = event.target;
        const activeCard = lookup.ActiveCard();
        if (!activeCard) {
          flashHint("Select a card first (click or drag it), then click a cell to place it.");
          return state;
        }
        if (elemIs.Blocked(cell)) {
          flashHint(`That cell is blocked for ${activeCard.id}. Right-click a cell to change its blocks.`);
          return state;
        }
        if (elemIs.Occupied(cell)) {
          cmd.EmptyCell(cell);  // swap: current occupant returns to the dock
        }
        cmd.MoveCard(activeCard, cell);
        cmd.SelectCard(null);
        return Idle;
      },
    );

    // --- Unplace (click or drop on the dock) -----------------------------
    state.setEventHandler(Click.dock,
      (event) => {
        const activeCard = lookup.ActiveCard();
        const dock = component.Dock();
        if (!activeCard) { return state; }
        if (activeCard.parentDrop === dock) {
          return state;
        }
        cmd.MoveCard(activeCard, dock);
        cmd.SelectCard(null);
        return Idle;
      },
    );

    // --- Deselect (background click; Escape dispatches this) -------------
    state.setEventHandler(Click.bg,
      (event) => {
        if (lookup.ActiveCard()) {
          cmd.SelectCard(null);
          return Idle;
        }
        return state;
      },
    );

    // --- Right-click block/unblock --------------------------------------
    state.setEventHandler(Click.block,
      (event) => {
        assert(elemIs.Cell, event.target);
        const cell = event.target;
        const activeCard = lookup.ActiveCard();
        if (!activeCard) {
          flashHint("Select a card first, then right-click cells to block or unblock them.");
          return state;
        }
        cmd.ToggleConstraint({card: activeCard, cell: cell});
        return state;
      },
    );

    // --- Structure editing ------------------------------------------------
    state.setEventHandler(Click.rowAdd,
      async (event) => {
        const label = await component.Dialog().prompt({
          title: "Add a row", message: "Row label", value: settings.PLACEHOLDER,
        });
        if (label) { cmd.AddRow(label); }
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
      async (event) => {
        const label = await component.Dialog().prompt({
          title: "Add a column", message: "Column label", value: settings.PLACEHOLDER,
        });
        if (label) { cmd.AddColumn(label); }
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
      async (event) => {
        const label = await component.Dialog().prompt({
          title: "Add a card", message: "Card label", value: settings.PLACEHOLDER,
        });
        if (label) { cmd.AddCard(label); }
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
      async (event) => {
        const label = await component.Dialog().prompt({
          title: "Add an attribute", message: "Attribute name", value: "Attribute",
        });
        if (label) { cmd.AddAttribute(label); }
        return state;
      },
    );
    state.setEventHandler(Click.attributeRemove,
      (event) => {
        cmd.RemoveAttribute(event.target.dataset.label);
        return state;
      },
    );

    // --- Renaming ---------------------------------------------------------
    state.setEventHandler(Update.label,
      (event) => {
        const target = event.target;
        if (elemIs.Card(target)) { cmd.RenameCard(target); }
        else if (elemIs.RowHead(target)) { cmd.RenameRow(target); }
        else if (elemIs.ColHead(target)) { cmd.RenameColumn(target); }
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

    // --- Import / export / clear ------------------------------------------
    state.setEventHandler(Click.clearBoard,
      (event) => { cmd.ClearBoard(); return Idle; },
    );
    state.setEventHandler(Click.importJSON,
      (event) => {
        let input = event.target.querySelector("input");
        if (input.files.length === 0) {
          flashHint("No JSON file selected — click Import and pick a file first.");
          return state;
        }
        input.files[0].text().then(text => {
          let json;
          try {
            json = JSON.parse(text);
          } catch (error) {
            component.Dialog().alert(`Could not parse JSON file: ${error.message}`);
            return;
          }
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
  wireHandlers(Idle);
  wireHandlers(CardSelected);

  // Mode switching is board state (CSS), not a FSM transition — but
  // the help bar follows the mode.
  context.addEventListener("update-mode", syncHelp);

  initAutosave(context);

  // Escape deselects the active card
  context.ownerDocument.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && lookup.ActiveCard()) {
      context.dispatchEvent(Click.bg);
    }
    // Undo/redo shortcuts — but never hijack text-input undo
    const inText = event.target.closest?.("input, textarea");
    if (inText) { return; }
    const isUndo = (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z" && !event.shiftKey;
    const isRedo = (event.ctrlKey || event.metaKey) &&
      (event.key.toLowerCase() === "y" || (event.key.toLowerCase() === "z" && event.shiftKey));
    if (isUndo || isRedo) {
      event.preventDefault();
      context.dispatchEvent(isUndo ? Click.undo : Click.redo);
    }
  });

  // Undo/redo
  context.addEventListener(Click.undo.type, () => {
    if (history.undo()) { flashHint("Undone."); }
    updateHistoryButtons();
  });
  context.addEventListener(Click.redo.type, () => {
    if (history.redo()) { flashHint("Redone."); }
    updateHistoryButtons();
  });

  // Keep history buttons in sync after every captured command and
  // after imports/resets
  context.addEventListener("history-changed", updateHistoryButtons);
  context.addEventListener("board-reset", updateHistoryButtons);

  // Board resets (import / clear) rebuild the help element;
  // re-sync it with the current state's help contents.
  context.addEventListener("board-reset", syncHelp);

  // --- Replace hint in the status bar ---------------------------------
  // While pointing (or dragging) at an occupied cell with a card
  // selected, the help bar names the card that will be replaced.
  const restoreHelp = () => {
    if (!context.__hoverHelp) { return; }
    context.__hoverHelp = false;
    syncHelp();
  };
  const occupantUnderPointer = (event) => {
    const cell = event.target.closest?.(".drop.cell");
    if (!cell || !lookup.ActiveCard()) { return null; }
    const occupant = cell.querySelector("board-card");
    return (occupant && occupant !== lookup.ActiveCard()) ? occupant.id : null;
  };
  context.addEventListener("mouseover", (event) => {
    const occupant = occupantUnderPointer(event);
    if (occupant) {
      context.__hoverHelp = true;
      component.Help().update(
        [`Click to replace "${occupant}" — it will return to the Dock.`]
      );
    } else {
      restoreHelp();
    }
  });
  context.addEventListener("mouseout", (event) => {
    // Moving between children of the same cell must not flicker
    const cell = event.target.closest?.(".drop.cell");
    if (cell && event.relatedTarget && cell.contains(event.relatedTarget)) {
      return;
    }
    restoreHelp();
  });
  context.addEventListener("dragover", (event) => {
    const occupant = occupantUnderPointer(event);
    if (occupant && !context.__hoverHelp) {
      context.__hoverHelp = true;
      component.Help().update(
        [`Drop to replace "${occupant}" — it will return to the Dock.`]
      );
    }
  });
  ["drop", "dragend", "dragleave"].forEach(type =>
    context.addEventListener(type, restoreHelp)
  );

  INITSTATE.receive(context);
  return INITSTATE;
};
