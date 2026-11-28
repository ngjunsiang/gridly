/* enable strict mode */
"use strict";

class ConstraintRule {
  constructor(cardNode, cellNode) {
    this.card = cardNode;
    this.cellNode = cellNode;
  }
}

class CardRule extends HTMLElement {
  constructor(cardNode) {
    super();
    this.card = cardNode;
  }
  add(cellNode) {
    let cellRule = Array.from(this.childNodes).find(
      cellRule => cellRule === cellNode
    );
    if (!cellRule) {
      cellRule = new CellRule(cellNode);
      this.appendChild(cellRule);
    }
  }
}
customElements.define('card-rule', CardRule, { extends: 'dt'});

class CellRule extends HTMLElement {
  constructor(cellNode) {
    super();
    this.cell = cellNode;
    this.innerHTML = `${cellNode.rowId}, ${cellNode.colId}`;
  }
  get card() { return this.parentNode.card; }
}
customElements.define('cell-rule', CellRule, { extends: 'dd'});

class Constraint extends HTMLElement {
  constructor() {
    super();
    this.innerHTML = `
    <h3>Active constraints</h3>
    <dl></dl>
    `;
  }
  contains(query) { return this.query(query).length > 0 }
  query(query) {
    let { card, cell } = query;
    let result = Array.from(this.querySelectorAll("dd"))
    .filter(cellRule => {
      if (card && (card !== cellRule.card)) return false;
      if (cell && (cell !== cellRule.cell)) return false;
      return true;
    }).map(cellRule => [cellRule.card, cellRule.cell]);
    return result;
  }
  add(query) {
    let { card, cell } = query;
    let cardRule = Array.from(this.querySelectorAll("dt")).find(
      cardRule => cardRule === card
    );
    if (!cardRule) {
      cardRule = new CardRule(card);
      this.querySelector("dl").appendChild(cardRule);
    }
    cardRule.add(cell);
  }
  remove(query) {
    let { card, cell } = query;
    Array.from(this.querySelectorAll("dd"))
    .forEach(cellRule => {
      if (card && (card !== cellRule.card)) return false;
      if (cell && (cell !== cellRule.cell)) return false;
      cellRule.remove();
    });
    Array.from(this.querySelectorAll("dt"))
    .forEach(cardRule => {
      if (cardRule.childNodes.length === 0) cardRule.remove();
    });
  }
  json() {
    let json = this.query({}).map(pair => pair.map(item => item.json()));
    return json ? json : {};
  }
}

export { Constraint };