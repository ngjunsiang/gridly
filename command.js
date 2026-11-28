/* enable strict mode */
"use strict";

import { settings } from './config.js';

/**
 * Ises are standalone functions that check whether an element is
 * a particular type.
 */
const initIs = () => {
  return Object.freeze({
    Card: elem => elem.classList.contains("card"),
    Cell: elem => elem.classList.contains("cell"),
    Row: elem => elem.tagName === "TR",
    ColHead: elem => elem.classList.contains("column-head"),
    Dock: elem => elem.classList.contains("dock"),
    Droppable: elem => elem.classList.contains("drop"),
    Blocked: elem => elem.classList.contains("block"),
    Occupied: elem => elem.childNodes.length > 0,
    Selectable: elem => console.log("Not implemented yet"),
  });
};

/**
 * Effects are standalone functions that only affect the component
 * that is passed in arguments.
 */
const initEffect = () => {
  return Object.freeze({
    Select: card => card.classList.add('select'),
    Deselect: card => card.classList.remove('select'),
    Block: cell => cell.classList.add('block'),
    Unblock: cell => cell.classList.remove('block'),
    Hide: elem => elem.classList.add('hidden'),
    Unhide: elem => elem.classList.remove('hidden'),
  });
};

/**
 * Components are helper functions for retrieving main app components.
 */
const initComponent = (context) => {
  return Object.freeze({
    Root: () => context,
    Dock: () => context.querySelector('puzzle-dock'),
    Grid: () => context.querySelector('table[is="puzzle-grid"]'),
    Constraint: () => context.querySelector('puzzle-constraint'),
    Help: () => context.querySelector("puzzle-help"),
  })
};

/**
 * Lookups are helper functions that find components to act on.
 * Lookup functions should not apply any effects.
 */
const initLookup = (component) => {
  return Object.freeze({
    ActiveCard: () => component.Root().activeCard,
    CardFromId: (id) => component.Root().querySelector(`.card[id="${id}"]`),
    RowFromId: (id) => component.Root().querySelector(`th.row-header[id="${id}"]`),
    ColFromId: (id) => component.Root().querySelector(`th.column-header[id="${id}"]`),
    AllCards: () => component.Root().querySelectorAll(".card"),
    AllRows: () => component.Root().querySelectorAll("th.row-header"),
    AllColumns: () => component.Root().querySelectorAll("th.column-header"),
    CellFromRowCol: (rowId, colId) => {
      let grid = component.Grid();
      let headerRow = grid.headerRow;
      let colHeader = headerRow.querySelector(`th[id="${colId}"]`);
      let colIndex = Array.from(headerRow.childNodes).indexOf(colHeader);
      let cell = grid.querySelector(`tr[id="${rowId}"]`).childNodes[colIndex];
      return cell;
    },
    BlockedCells: (card) => {
      return component.Constraint().query({card: card})
      .map(cardAndCell => cardAndCell[1]);
    },
    EditElements: () => Array.from(
      component.Root().querySelectorAll(".edit-mode")
    ),
    NearestDrop: (card) => card.closest('.drop'),
  });
};



/**
 * Uses Command pattern to encapsulate actions
 * to be executed.
 * See https://www.dofactory.com/javascript/design-patterns/command
 * Each Command takes in:
 * - target: the object to be acted on
 * - param: parameters to be supplied to command
 * 
 * 
 * Validation is assumed to have been carried out prior to calling
 * the Command. Any checks carried out here are for the sole purpose
 * of determining appropriate action.
 */

const initCommand = (context) => {
  const elemIs = initIs();
  const effect = initEffect();
  const component = initComponent(context);
  const lookup = initLookup(component);

  return Object.freeze({
    UpdateHelp: function(helpContents) {
      component.Help().update(helpContents);
    },

    

    SelectCard: function(card = null) {
      // Sets active card (if card is null, deselects card)
      // Applies block styling on constrained cells
      // See also: ToggleConstraint
      let activeCard = lookup.ActiveCard();
      if (activeCard) {
        effect.Deselect(activeCard);
        lookup.BlockedCells(activeCard).forEach(
          cell => effect.Unblock(cell)
        );
      };
      if (card) {
        effect.Select(card);
        lookup.BlockedCells(card).forEach(
          cell => effect.Block(cell)
        );
      }
      component.Root().activeCard = card;
    },

    AddConstraint: function(cardId, rowId, colId) {
      let card = component.Root().querySelector(`.card[id="${cardId}"]`);
      let cell = lookup.CellFromRowCol(rowId, colId);
      component.Constraint().add({card: card, cell: cell});
    },

    RemoveConstraint: function(cellRule) {
      console.error("Command.RemoveConstraint not yet implemented");
    },

    ToggleConstraint: function(query) {
      // If the query returns a constraint, remove it.
      // Otherwise, add it.
      // See also: SelectCard

      // ToggleConstraint requires both card and cell to be specified in the query (this should only return one result)
      console.assert(query.card && query.cell, `ToggleConstraint() query argument ${query} is missing "card" and/or "cell" keys`)
      let cardIsActive = (query.card === lookup.ActiveCard()) ? true : false;
      let constraint = component.Constraint();

      if (constraint.contains(query)) {
        constraint.remove(query);
        if (cardIsActive) effect.Unblock(query.cell);
      } else {
        constraint.add(query);
        if (cardIsActive) effect.Block(query.cell);
      }
    },

    EmptyCell: function(cell) {
      // See also: MoveCard
      let dock = component.Dock();
      Array.from(cell.childNodes).forEach(
        card => dock.adopt(card)
      );
    },

    AddCard: function(newId) {
      newId = newId ? newId : window.prompt("Enter id for new card", settings.PLACEHOLDER);
      component.Dock().insertCard(newId);
    },

    MoveCard: function(card, destination) {
      // See also: EmptyCell
      destination.adopt(card);
    },

    RemoveCard: function(card) {
      component.Constraint().remove({card: card});
      card.remove();
    },

    AddRow: function(newId) {
      newId = newId ? newId : window.prompt("Enter id for new row", settings.PLACEHOLDER);
      component.Grid().insertRow(-1, newId);
    },

    MoveRow: function(index, row) { console.error("Not implemented"); },

    RemoveRow: function(row) {
      Array.from(row.querySelector("td")).forEach(
        cell => component.Constraint().remove({cell: cell})
      );
      row.remove();
      // console.error("Not implemented");
    },

    AddColumn: function(newId) {
      newId = newId ? newId : window.prompt("Enter id for new column", settings.PLACEHOLDER);
      component.Grid().insertColumn(-1, newId);
    },

    MoveColumn: function(index, colHeader) {
      console.error("Command.MoveColumn not yet implemented");
    },

    RemoveColumn: function(colHeader) {
      console.error("Command.RemoveColumn not yet implemented");
    },

    ExportJSON: function() {
      let root = component.Root();
      let cards = Array.from(root.querySelectorAll(".card")).map(
        cardNode => cardNode.json()
      );
      let rows = Array.from(root.querySelectorAll(".row-head")).map(
        rowHead => rowHead.json()
      );
      let columns = Array.from(root.querySelectorAll(".column-head")).map(
        colHead => colHead.json()
      );
      let constraints = component.Constraint().json();
      return { cards, rows, columns, constraints };
    },

    ExportExcel: function() {
      let grid = component.Grid();
      let tableJSON = [];
      tableJSON.push(
        Array.from(grid.querySelector("thead").childNodes)
          .map(node => node.id ? node.id : null)
      );
      let rows = Array.from(grid.querySelector("tbody").childNodes);
      let allrowdata = rows.map(row => {
        let thisrowdata = Array.from(row.childNodes).map(cell => {
          if (cell.tagName === "TH") { return cell.id; }
          else if (cell.tagName === "TD") {
            return Array.from(cell.childNodes).map(node => node.id).join(', ');
          }
        });
        return thisrowdata;
      });
      tableJSON.push(...allrowdata);
      return tableJSON;
    },
  })
};



export { initIs, initEffect, initComponent, initLookup, initCommand };