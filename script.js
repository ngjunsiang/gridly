/*
Copyright (c) 2020, www.url.com All rights reserved.
Code licensed under the BSD License: http://www.redips.net/license/
https://www.webtips.dev/how-to-create-native-drag-and-drop-functionality-in-javascript
version 0.0.1
Oct 26, 2020.
*/
/* enable strict mode */
"use strict";

import { initCommand } from './command.js';
import { initStateMachine } from "./state.js";

import { Puzzle } from "./component/Puzzle.js";
customElements.define('puzzle-app', Puzzle);

// EXPERIMENTAL
import { FieldList } from "./component/Text.js";  // <editable-field>



const app = document.querySelector("puzzle-app");
const state = initStateMachine(app);

function puzzle_init(data) {
  let cmd = initCommand(app);
  if (!data) { console.error(`${this.name}: No data`); }
  if (data.rows) {
    data.rows.forEach(rowId => cmd.AddRow(rowId));
  }
  if (data.columns) {
    data.columns.forEach(colId => cmd.AddColumn(colId));
  }
  if (data.cards) {
    data.cards.forEach(card => cmd.AddCard(card.card));
  }
  if (data.constraints) {
    data.constraints.forEach(constraint => cmd.AddConstraint(
      constraint.card, constraint.row, constraint.column
    ));
  };
}

let puzzleData = {"rows":["Day 1 Slot 1","Day 1 Slot 2","Day 1 Slot 3","Day 1 Slot 4","Day 1 Slot 5","Day 2 Slot 1","Day 2 Slot 2","Day 2 Slot 3","Day 2 Slot 4","Day 2 Slot 5","Day 3 Slot 1","Day 3 Slot 2","Day 3 Slot 3","Day 3 Slot 4","Day 3 Slot 5","Day 4 Slot 1","Day 4 Slot 2","Day 4 Slot 3","Day 4 Slot 4","Day 4 Slot 5","Day 5 Slot 1","Day 5 Slot 2","Day 5 Slot 3","Day 5 Slot 4","Day 5 Slot 5"],"columns":["Room 1","Room 2","Room 3","Room 4","Room 5","Room 6","Room 7","Room 8","Room 9"],"cards":[{"card":"NY001"},{"card":"NY002"},{"card":"NY003"},{"card":"NY004"},{"card":"NY005"},{"card":"NY006"},{"card":"NY007"},{"card":"NY008"},{"card":"NY009"},{"card":"NY010"},{"card":"NY011"},{"card":"NY012"},{"card":"NY013"},{"card":"NY014"},{"card":"NY015"},{"card":"NY016"},{"card":"NY017"},{"card":"NY018"},{"card":"NY019"},{"card":"NY020"},{"card":"NY021"},{"card":"NY022"},{"card":"NY023"},{"card":"NY024"},{"card":"NY025"},{"card":"NY026"},{"card":"NY027"},{"card":"NY028"},{"card":"NY029"},{"card":"NY030"},{"card":"NY031"},{"card":"NY032"},{"card":"NY033"},{"card":"NY034"},{"card":"NY035"},{"card":"NY036"},{"card":"NY037"},{"card":"NY038"},{"card":"NY039"},{"card":"NY040"},{"card":"NY041"},{"card":"NY042"},{"card":"NY043"},{"card":"NY044"},{"card":"NY045"},{"card":"NY046"},{"card":"NY047"},{"card":"NY048"},{"card":"NY049"},{"card":"NY050"},{"card":"NY051"},{"card":"NY052"},{"card":"NY053"},{"card":"NY054"},{"card":"NY055"},{"card":"NY056"},{"card":"NY057"},{"card":"NY058"},{"card":"NY059"},{"card":"NY060"},{"card":"NY061"},{"card":"NY062"},{"card":"NY063"},{"card":"NY064"},{"card":"NY065"},{"card":"NY066"},{"card":"NY067"},{"card":"NY068"},{"card":"NY069"},{"card":"NY070"},{"card":"NY071"},{"card":"NY072"},{"card":"NY073"},{"card":"NY074"},{"card":"NY075"},{"card":"NY076"},{"card":"NY077"},{"card":"NY078"},{"card":"NY079"},{"card":"NY080"},{"card":"NY081"},{"card":"NY082"},{"card":"NY083"},{"card":"NY084"},{"card":"NY085"},{"card":"NY086"},{"card":"NY087"},{"card":"NY088"},{"card":"NY089"},{"card":"NY090"},{"card":"NY091"},{"card":"NY092"},{"card":"NY093"},{"card":"NY094"},{"card":"NY095"},{"card":"NY096"},{"card":"NY097"},{"card":"NY098"},{"card":"NY099"},{"card":"NY100"},{"card":"NY101"},{"card":"NY102"},{"card":"NY103"},{"card":"NY104"},{"card":"NY105"},{"card":"NY106"},{"card":"NY107"},{"card":"NY108"},{"card":"NY109"},{"card":"NY110"},{"card":"NY111"},{"card":"NY112"},{"card":"NY113"},{"card":"NY114"},{"card":"NY115"},{"card":"NY116"},{"card":"NY117"},{"card":"NY118"},{"card":"NY119"},{"card":"NY120"},{"card":"NY121"},{"card":"NY122"},{"card":"NY123"},{"card":"NY124"},{"card":"NY125"},{"card":"NY126"},{"card":"NY127"},{"card":"NY128"},{"card":"NY129"},{"card":"NY130"},{"card":"NY131"},{"card":"NY132"},{"card":"NY133"},{"card":"NY134"},{"card":"NY135"},{"card":"NY136"},{"card":"NY137"},{"card":"NY138"},{"card":"NY139"},{"card":"NY140"},{"card":"NY141"},{"card":"NY142"},{"card":"NY143"},{"card":"NY144"},{"card":"NY145"},{"card":"NY146"},{"card":"NY147"},{"card":"NY148"},{"card":"NY149"},{"card":"NY150"},{"card":"NY151"},{"card":"NY152"},{"card":"NY153"},{"card":"NY154"},{"card":"NY155"},{"card":"NY156"},{"card":"NY157"},{"card":"NY158"},{"card":"NY159"},{"card":"NY160"},{"card":"NY161"},{"card":"NY162"},{"card":"NY163"},{"card":"NY164"},{"card":"NY165"}],"constraints":[{"card":"NY009","row":"Day 1 Slot 1","column":"Room 1"},{"card":"NY009","row":"Day 1 Slot 2","column":"Room 1"},{"card":"NY009","row":"Day 1 Slot 3","column":"Room 1"}]};
puzzle_init(puzzleData);