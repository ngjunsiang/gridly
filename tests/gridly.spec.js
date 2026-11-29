import { test, expect } from "@playwright/test";

// Every test starts from a clean board: no saved state, fresh seed.
test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.evaluate(async () => {
    await Promise.all((await navigator.serviceWorker.getRegistrations()).map(r => r.unregister()));
    await Promise.all((await caches.keys()).map(k => caches.delete(k)));
    localStorage.removeItem("gridly:board");
    localStorage.removeItem("gridly:showFields");
  });
  await page.reload({ waitUntil: "load" });
  await page.waitForFunction(() =>
    document.querySelector("board-app")?.cards?.length > 0);
});

// Cell addressing always uses DOM tr.cells indexes: cells[0] is the
// row header th, cells[1..n] are the data cells. (Playwright's
// locator("td").nth(i) skips the th — never mix the two.)
const cellHandle = (page, row, domCellIdx) => page.evaluateHandle(([r, c]) =>
  document.querySelector("board-app").querySelectorAll("tbody tr")[r].cells[c],
  [row, domCellIdx]);

const cellClick = (page, row, domCellIdx, button = "left") =>
  page.evaluate(([r, c, btn]) => {
    const cell = document.querySelector("board-app").querySelectorAll("tbody tr")[r].cells[c];
    cell.dispatchEvent(btn === "right"
      ? new MouseEvent("contextmenu", { bubbles: true, cancelable: true })
      : new MouseEvent("click", { bubbles: true }));
  }, [row, domCellIdx, button]);

const cellRect = async (page, row, domCellIdx) => {
  const handle = await cellHandle(page, row, domCellIdx);
  return handle.evaluate(el => {
    const r = el.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
};

const select = (page, cardId) => page.evaluate((id) => {
  const b = document.querySelector("board-app");
  [...b.querySelectorAll(".card")].find(c => c.id === id)
    .querySelector("input.card-name").click();
}, cardId);

const dragTo = (page, cardId, row, domCellIdx) => page.evaluate(({ cardId, row, cellIdx }) => {
  const b = document.querySelector("board-app");
  const card = [...b.querySelectorAll(".card")].find(c => c.id === cardId);
  const cell = b.querySelectorAll("tbody tr")[row].cells[cellIdx];
  const dt = new DataTransfer();
  card.dispatchEvent(new DragEvent("dragstart", { bubbles: true, dataTransfer: dt }));
  cell.dispatchEvent(new DragEvent("dragover", { bubbles: true, cancelable: true, dataTransfer: dt }));
  const cls = cell.classList.contains("drag-over-valid") ? "valid"
    : cell.classList.contains("drag-over-replace") ? "replace"
    : cell.classList.contains("drag-over-invalid") ? "invalid" : "none";
  cell.dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: dt }));
  card.dispatchEvent(new DragEvent("dragend", { bubbles: true, dataTransfer: dt }));
  return cls;
}, { cardId, row, cellIdx: domCellIdx });

const placedIn = (page, row, domCellIdx) => page.evaluate(([r, c]) =>
  document.querySelector("board-app").querySelectorAll("tbody tr")[r].cells[c]
    .querySelector("board-card")?.id ?? null, [row, domCellIdx]);

const storedBoard = (page) => page.evaluate(() => {
  const parsed = JSON.parse(localStorage.getItem("gridly:board"));
  return parsed.version === 1 ? parsed.board : parsed;
});

test.describe("boot", () => {
  test("seeds the demo board on first visit", async ({ page }) => {
    const s = await page.evaluate(() => {
      const b = document.querySelector("board-app");
      return {
        rows: b.rows, columns: b.columns, cards: b.cards.length,
        state: b.__state?.name, mode: b.dataset.mode,
      };
    });
    expect(s.rows).toEqual(["Monday", "Tuesday", "Wednesday"]);
    expect(s.columns).toEqual(["Room A", "Room B", "Room C"]);
    expect(s.cards).toBe(6);
    expect(s.mode).toBe("scheduling");
    expect(s.state).toBe("Idle");
  });

  test("persists placements across reloads (versioned envelope)", async ({ page }) => {
    await dragTo(page, "Card 1", 0, 3);
    const saved = await storedBoard(page);
    expect(saved.cards.find(c => c.id === "Card 1").in.element).toBe("cell");
    await page.reload({ waitUntil: "load" });
    expect(await placedIn(page, 0, 3)).toBe("Card 1");
  });

  test("loads legacy unversioned boards", async ({ page }) => {
    await page.evaluate(() => {
      localStorage.setItem("gridly:board", JSON.stringify({
        rows: ["Legacy"], columns: ["Old"],
        cards: [{ id: "Old Card", fields: {}, in: { element: "dock" } }],
        constraints: [],
      }));
    });
    await page.reload({ waitUntil: "load" });
    expect(await page.evaluate(() => document.querySelector("board-app").rows))
      .toEqual(["Legacy"]);
  });
});

test.describe("placement", () => {
  test("click-to-place moves a card and clears selection", async ({ page }) => {
    await select(page, "Card 2");
    await cellClick(page, 1, 2);
    expect(await placedIn(page, 1, 2)).toBe("Card 2");
    expect(await page.evaluate(() =>
      document.querySelector("board-app").activeCard)).toBeNull();
  });

  test("drag: reject blocked, place empty, swap occupied", async ({ page }) => {
    expect(await dragTo(page, "Card 1", 0, 1)).toBe("invalid");
    expect(await dragTo(page, "Card 2", 1, 2)).toBe("valid");
    expect(await dragTo(page, "Card 3", 1, 2)).toBe("replace");
    expect(await placedIn(page, 1, 2)).toBe("Card 3");
    expect(await page.evaluate(() =>
      [...document.querySelector("board-app").querySelector("board-dock").querySelectorAll(".card")]
        .some(c => c.id === "Card 2"))).toBe(true);
  });

  test("hover affordances: green + on empty, orange ⇄ on occupied", async ({ page }) => {
    // Card 1 placed at Wednesday/Room A; Card 2 selected
    await dragTo(page, "Card 1", 2, 1);
    await select(page, "Card 2");
    // hover the EMPTY cell Tuesday/Room C -> green +
    const emptyPt = await cellRect(page, 1, 3);
    await page.mouse.move(emptyPt.x, emptyPt.y);
    await page.waitForTimeout(200);
    const empty = await page.evaluate(() => {
      const cell = document.querySelector("board-app").querySelectorAll("tbody tr")[1].cells[3];
      const cs = getComputedStyle(cell);
      return { bg: cs.backgroundColor, outline: cs.outlineColor, badge: getComputedStyle(cell, "::after").content };
    });
    expect(empty.bg).toBe("rgb(220, 252, 231)");   // --ok-soft
    expect(empty.outline).toBe("rgb(22, 163, 74)"); // --ok
    expect(empty.badge).toContain("+");
    // hover the OCCUPIED cell Wednesday/Room A (Card 1) -> orange ⇄
    const occPt = await cellRect(page, 2, 1);
    await page.mouse.move(occPt.x, occPt.y);
    await page.waitForTimeout(200);
    const occ = await page.evaluate(() => {
      const cell = document.querySelector("board-app").querySelectorAll("tbody tr")[2].cells[1];
      const cs = getComputedStyle(cell);
      return {
        bg: cs.backgroundColor, badge: getComputedStyle(cell, "::after").content,
        occupantBorder: getComputedStyle(cell.querySelector("board-card")).borderColor,
      };
    });
    expect(occ.bg).toBe("rgb(255, 237, 213)");      // --replace-soft
    expect(occ.badge).toContain("⇄");
    expect(occ.occupantBorder).toBe("rgb(234, 88, 12)"); // --replace
  });
});

test.describe("constraints", () => {
  test("right-click block/unblock keeps grid intact and saves", async ({ page }) => {
    await select(page, "Card 5");
    await cellClick(page, 1, 2, "right");
    expect(await page.evaluate(() =>
      document.querySelector("board-app").querySelectorAll("tbody tr")[1].cells[2]
        .classList.contains("block"))).toBe(true);
    expect(await page.evaluate(() =>
      document.querySelector("board-app").querySelectorAll("tbody tr")[1].cells.length)).toBe(4);
    expect((await storedBoard(page)).constraints).toHaveLength(4);
    await cellClick(page, 1, 2, "right");
    expect(await page.evaluate(() =>
      document.querySelector("board-app").querySelectorAll("tbody tr")[1].cells[2]
        .classList.contains("block"))).toBe(false);
    expect(await page.evaluate(() =>
      document.querySelector("board-app").querySelectorAll("tbody tr")[1].cells.length)).toBe(4);
    expect((await storedBoard(page)).constraints).toHaveLength(3);
  });
});

test.describe("modes", () => {
  test("edit controls follow the toggle; labels always visible", async ({ page }) => {
    // Mode gating uses visibility (zero-shift layout), not display
    await page.locator(".mode-label[data-mode='edit']").click();
    expect(await page.evaluate(() => {
      const b = document.querySelector("board-app");
      return {
        editShown: [...b.querySelectorAll(".edit-mode")].some(el => getComputedStyle(el).visibility !== "hidden"),
        label: getComputedStyle(b.querySelector("th.row-head input.head-name")).display !== "none",
      };
    })).toEqual({ editShown: true, label: true });
    await page.locator(".mode-label[data-mode='scheduling']").click();
    expect(await page.evaluate(() => {
      const b = document.querySelector("board-app");
      return {
        editHidden: [...b.querySelectorAll(".edit-mode")].every(el => getComputedStyle(el).visibility === "hidden"),
        label: getComputedStyle(b.querySelector("th.row-head input.head-name")).display !== "none",
        readOnly: b.querySelector("th.row-head input.head-name").readOnly,
      };
    })).toEqual({ editHidden: true, label: true, readOnly: true });
  });

  test("renames propagate to captions and saves (Edit mode only)", async ({ page }) => {
    await page.locator(".mode-label[data-mode='edit']").click();
    await page.evaluate(() => {
      const b = document.querySelector("board-app");
      const input = b.querySelector("th.row-head input.head-name");
      input.value = "Day 1";
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });
    const r = await page.evaluate(() => {
      const b = document.querySelector("board-app");
      return {
        rows: b.rows,
        caption: [...b.querySelectorAll("board-constraints dd")]
          .some(dd => dd.textContent.startsWith("Day 1")),
        savedFirstRow: storedBoardFirstRow(),
      };
      function storedBoardFirstRow() {
        const parsed = JSON.parse(localStorage.getItem("gridly:board"));
        return (parsed.version === 1 ? parsed.board : parsed).rows[0];
      }
    });
    expect(r.rows[0]).toBe("Day 1");
    expect(r.caption).toBe(true);
    expect(r.savedFirstRow).toBe("Day 1");
    await page.locator(".mode-label[data-mode='scheduling']").click();
    await page.evaluate(() => {
      const b = document.querySelector("board-app");
      const input = b.querySelector("th.row-head input.head-name");
      input.value = "HIJACK";
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(await page.evaluate(() => document.querySelector("board-app").rows[0])).toBe("Day 1");
  });
});

test.describe("dialogs", () => {
  test("+ Row opens the in-page dialog and adds the row", async ({ page }) => {
    await page.locator(".mode-label[data-mode='edit']").click();
    await page.locator("button.add-row").click();
    await page.locator("input.dialog-input").fill("Thursday");
    await page.locator("button.dialog-ok").click();
    const r = await page.evaluate(() => {
      const b = document.querySelector("board-app");
      return { rows: b.rows, newCells: b.querySelectorAll("tbody tr")[3]?.cells.length };
    });
    expect(r.rows[3]).toBe("Thursday");
    expect(r.newCells).toBe(4);   // th + 3 data cells
    // cancel path adds nothing
    await page.locator("button.add-row").click();
    await page.locator("button.dialog-cancel").click();
    expect(await page.evaluate(() =>
      document.querySelector("board-app").rows)).toHaveLength(4);
  });
});

test.describe("undo/redo", () => {
  test("undo restores the previous board, redo re-applies", async ({ page }) => {
    await dragTo(page, "Card 1", 0, 3);
    await page.locator("button#undo-btn").click();
    expect(await placedIn(page, 0, 3)).toBeNull();
    await page.locator("button#redo-btn").click();
    expect(await placedIn(page, 0, 3)).toBe("Card 1");
  });

  test("Ctrl+Z / Ctrl+Y work; text-input undo is not hijacked", async ({ page }) => {
    await dragTo(page, "Card 1", 0, 3);
    await page.keyboard.press("Control+z");
    expect(await placedIn(page, 0, 3)).toBeNull();
    await page.keyboard.press("Control+y");
    expect(await placedIn(page, 0, 3)).toBe("Card 1");
    const input = page.locator("#dock-scroll .card input.card-name").first();
    await input.click();
    await input.press("Control+a");
    await input.pressSequentially("Renamed");
    await input.press("Control+z");
    expect(await input.inputValue()).not.toBe("Renamed");
  });
});

test.describe("keyboard", () => {
  test("arrows move focus; Enter places; aria-label set on focus", async ({ page }) => {
    await select(page, "Card 2");
    const before = await page.evaluate(() =>
      document.querySelector("board-app").querySelectorAll("tbody tr")[0].cells[1]
        .getAttribute("aria-label"));
    await page.evaluate(() =>
      document.querySelector("board-app").querySelectorAll("tbody tr")[0].cells[1].focus());
    await page.keyboard.press("ArrowDown");
    const focused = await page.evaluate(() =>
      document.activeElement === document.querySelector("board-app")
        .querySelectorAll("tbody tr")[1].cells[1]);
    expect(focused).toBe(true);
    await page.keyboard.press("Enter");
    expect(await placedIn(page, 1, 1)).toBe("Card 2");
    expect(before).toBe(null);   // labelled only on focus
    expect(await page.evaluate(() =>
      document.querySelector("board-app").querySelectorAll("tbody tr")[0].cells[1]
        .getAttribute("aria-label"))).toBe("Monday, Room A");
  });
});

test.describe("io", () => {
  test("export/clear/import round-trips identically", async ({ page }) => {
    await dragTo(page, "Card 1", 0, 3);
    const r = await page.evaluate(async () => {
      const b = document.querySelector("board-app");
      const state = await import("./board-state.js");
      const cmdMod = await import("./command.js");
      const before = state.exportBoardJSON(b);
      cmdMod.initCommand(b).ClearBoard();
      const cleared = b.rows.length + b.cards.length;
      state.importBoardJSON(b, before);
      const after = state.exportBoardJSON(b);
      return { cleared, identical: JSON.stringify(before) === JSON.stringify(after) };
    });
    expect(r.cleared).toBe(0);
    expect(r.identical).toBe(true);
  });
});
