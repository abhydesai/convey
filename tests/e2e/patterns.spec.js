// The patterns palette in a browser: placing a pattern by dragging it onto the grid or
// by picking it and clicking a cell, all of its cells or none (rule 12).
import { expect, test } from "@playwright/test";
import { cellPoint, clickCell, shownCells } from "./canvas-cells.js";

/** Return the point inside the grid's canvas at the centre of the cell at x, y. */
async function cellInGrid(page, x, y) {
  const box = await page.locator("#grid").boundingBox();
  const point = await cellPoint(page, x, y);
  return { x: point.x - box.x, y: point.y - box.y };
}

/** Drag a pattern from the palette and drop it on the cell at x, y. */
async function dropPattern(page, name, x, y) {
  const target = await cellInGrid(page, x, y);
  await page
    .getByRole("button", { name, exact: true })
    .dragTo(page.locator("#grid"), { targetPosition: target });
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Step" })).toBeEnabled();
  // These tests use cells up to 99, so the grid is made 100 by 100.
  for (const id of ["width", "height"]) {
    await page.locator(`#${id}`).fill("100");
    await page.locator(`#${id}`).press("Enter");
  }
});

test("a dragged glider adds its five cells at the drop cell", async ({ page }) => {
  await clickCell(page, 1, 1);
  await dropPattern(page, "Glider", 10, 20);
  expect(await shownCells(page)).toEqual([
    [1, 1],
    [10, 21],
    [11, 22],
    [12, 20],
    [12, 21],
    [12, 22],
  ]);
  await expect(page.locator("#alive-counter")).toHaveText("6");
});

test("a drop over the edge adds none of the pattern's cells", async ({ page }) => {
  await clickCell(page, 1, 1);
  await dropPattern(page, "Glider", 98, 50);
  expect(await shownCells(page)).toEqual([[1, 1]]);
  await expect(page.locator("#message")).toContainText("does not fit there");
});

test("a picked pattern is placed by a click on the grid, then unpicked", async ({
  page,
}) => {
  const blinker = page.getByRole("button", { name: "Blinker" });
  await blinker.click();
  await expect(blinker).toHaveAttribute("aria-pressed", "true");
  await clickCell(page, 30, 40);
  await expect(blinker).toHaveAttribute("aria-pressed", "false");
  // Move the pointer off the grid, so no outline is drawn over the cells.
  await page.mouse.move(0, 0);
  expect(await shownCells(page)).toEqual([
    [30, 40],
    [31, 40],
    [32, 40],
  ]);
  await expect(page.locator("#generation-counter")).toHaveText("0 of 100");
});

test("a picked pattern that does not fit stays picked and places nothing", async ({
  page,
}) => {
  const blinker = page.getByRole("button", { name: "Blinker" });
  await blinker.click();
  await clickCell(page, 99, 3);
  await expect(page.locator("#message")).toContainText("does not fit there");
  await expect(blinker).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  await expect(blinker).toHaveAttribute("aria-pressed", "false");
  await page.mouse.move(0, 0);
  expect(await shownCells(page)).toEqual([]);
});

test("the palette is disabled while a run is going", async ({ page }) => {
  // A blinker, so the run has cells to go on with.
  for (const x of [4, 5, 6]) await clickCell(page, x, 5);
  await page.getByRole("button", { name: "Go", exact: true }).click();
  await expect(page.getByRole("button", { name: "Glider", exact: true })).toBeDisabled();
  await page.getByRole("button", { name: "Pause" }).click();
  await expect(page.getByRole("button", { name: "Glider", exact: true })).toBeEnabled();
});
