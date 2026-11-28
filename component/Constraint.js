/* enable strict mode */
"use strict";

/**
 * A constraint rule maps a card to a list of blocked cells.
 * The DOM structure mirrors the data:
 *   <board-constraints>
 *     <dl>
 *       <dt is="card-rule">   one per constrained card
 *         <dd is="cell-rule"> one per blocked cell
 */
class CardRule extends HTMLElement {
  constructor(cardNode) {
    super();
    this.card = cardNode;
    this.refresh();
  }
  refresh() {
    // Update only the name span — the dd (cell rule) children must stay
    let span = this.querySelector(".rule-card-name");
    if (!span) {
      span = document.createElement("span");
      span.className = "rule-card-name";
      this.insertBefore(span, this.firstChild);
    }
    span.textContent = this.card.id;
  }
  add(cellNode) {
    let cellRule = Array.from(this.childNodes).find(
      node => node.cell === cellNode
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
    this.refresh();
  }
  refresh() {
    this.innerHTML = `${this.cell.rowId}, ${this.cell.colId}`;
  }
  get card() { return this.parentNode.card; }
}
customElements.define('cell-rule', CellRule, { extends: 'dd'});

class Constraint extends HTMLElement {
  constructor() {
    super();
    this.innerHTML = `
    <h3 title="Cells blocked per card — red on the grid when that card is selected">Blocked cells</h3>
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
      cardRule => cardRule.card === card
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
      if (cardRule.querySelectorAll("dd").length === 0) cardRule.remove();
    });
  }
  refreshAll() {
    // Captions cache row/column/card names; refresh after renames
    this.querySelectorAll("dt").forEach(cardRule => cardRule.refresh());
    this.querySelectorAll("dd").forEach(cellRule => cellRule.refresh());
  }
  json() {
    return this.query({}).map(([card, cell]) => ({
      card: card.id,
      row: cell.rowId,
      column: cell.colId,
    }));
  }
}

export { Constraint };
