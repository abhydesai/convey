// The page's layout in a browser: every control is in view without scrolling, the
// palette says what each pattern does, and an empty grid says how to start.
import { expect, test } from "@playwright/test";
import { clickCell } from "./canvas-cells.js";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Step" })).toBeEnabled();
});

test("every control is in the window without scrolling", async ({ page }) => {
  const controls = [
    page.getByRole("button", { name: "Go", exact: true }),
    page.getByRole("button", { name: "Clear" }),
    page.locator("#generations"),
    page.locator("#speed"),
    page.locator("#width"),
    page.locator("#height"),
    page.getByRole("button", { name: "Gosper glider gun" }),
    page.getByText("Cells as text"),
    page.locator("#grid"),
  ];
  for (const control of controls) await expect(control).toBeInViewport({ ratio: 1 });
  const scrolls = await page.evaluate(() =>
    [...document.querySelectorAll("*")]
      .filter((element) => element.scrollHeight > element.clientHeight + 1)
      .filter((element) => /auto|scroll/.test(getComputedStyle(element).overflowY))
      .map((element) => element.className || element.tagName),
  );
  expect(scrolls).toEqual([]);
});

test("the grid sits against the rail and under the buttons, mid-window", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1600, height: 800 });
  // The grid is redrawn for the new window a moment after it changes.
  const gridHeight = () => page.locator("#grid").evaluate((grid) => grid.clientHeight);
  await expect.poll(gridHeight).toBeGreaterThan(600);
  const box = await page.evaluate(() => {
    const rect = (selector) => document.querySelector(selector).getBoundingClientRect();
    const [grid, rail] = [rect("#grid"), rect(".rail")];
    return {
      go: rect("#go").left - grid.left,
      page: rect(".bar").width,
      height: grid.height / innerHeight,
      gap: grid.left - rail.right,
      left: rail.left,
      right: innerWidth - grid.right,
    };
  });
  // The grid is square at the start, so the window's height is what limits it.
  expect(box.height).toBeGreaterThan(0.75);
  expect(box.gap).toBeLessThan(24);
  expect(Math.abs(box.go)).toBeLessThan(4);
  // The page is as wide as the rail and the grid's column, with the window's spare
  // width shared between its two sides.
  expect(box.page).toBeLessThan(1100);
  expect(Math.abs(box.left - (1600 - box.page) / 2)).toBeLessThan(2);
});

test("each pattern in the palette says what it does", async ({ page }) => {
  const block = page.getByRole("button", { name: "Block", exact: true });
  await expect(block).toHaveAccessibleDescription("Never changes");
  const glider = page.getByRole("button", { name: "Glider", exact: true });
  await expect(glider).toHaveAccessibleDescription("Travels diagonally");
  await expect(page.getByText("Travels diagonally")).toBeVisible();
});

test("an empty grid says how to start, until it has a cell", async ({ page }) => {
  const hint = page.getByText("Draw cells here, or drag in a pattern");
  await expect(hint).toBeVisible();
  await clickCell(page, 3, 7);
  await expect(hint).toBeHidden();
  await page.getByRole("button", { name: "Clear" }).click();
  await expect(hint).toBeVisible();
});
