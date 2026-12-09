// The page's layout in a browser: every control is in view without scrolling, the
// palette says what each pattern does, and an empty grid says how to start.
import { expect, test } from "@playwright/test";
import { cellPoint, clickCell } from "./canvas-cells.js";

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

test("the bar stays on one line inside the page at the largest counts", async ({
  page,
}) => {
  // The longest the bar gets on this grid: Pause showing, and the largest N.
  await page.evaluate(() => {
    /** @type {any} */ (document.getElementById("go")).textContent = "Pause";
    /** @type {any} */ (document.getElementById("generation-counter")).value =
      "10000 of 10000";
    /** @type {any} */ (document.getElementById("alive-counter")).value = "2500";
  });
  const box = await page.evaluate(() => {
    const rect = (selector) => document.querySelector(selector).getBoundingClientRect();
    return {
      spill: rect(".cells-text").right - rect(".bar").right,
      barHeight: rect(".bar").height,
      scroll: document.documentElement.scrollWidth - innerWidth,
    };
  });
  expect(box.spill).toBeLessThanOrEqual(0);
  expect(box.barHeight).toBeLessThan(70);
  expect(box.scroll).toBeLessThanOrEqual(0);
});

test("the edge notice and a message take no room from the grid", async ({ page }) => {
  const room = () => page.locator("#sheet").evaluate((sheet) => sheet.clientHeight);
  const before = await room();
  // Shown as the page shows them, and measured while both are on screen.
  await page.evaluate(() => {
    /** @type {any} */ (document.getElementById("edge-notice")).hidden = false;
    /** @type {any} */ (document.getElementById("message")).textContent =
      "The Glider does not fit there: part of it would be outside.";
  });
  await expect(page.locator("#edge-notice")).toBeVisible();
  await expect(page.locator("#message")).toBeVisible();
  expect(await room()).toBe(before);
  const clipped = await page.evaluate(() => {
    const rect = (selector) => document.querySelector(selector).getBoundingClientRect();
    return rect("#grid").bottom - rect("#sheet").bottom;
  });
  expect(clipped).toBeLessThanOrEqual(0);
});

test("a grid taller than a short window's room can be scrolled to its last row", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 560 });
  await page.locator("#height").fill("500");
  await page.locator("#height").press("Enter");
  const below = await page.evaluate(() => {
    const sheet = /** @type {HTMLElement} */ (document.getElementById("sheet"));
    const grid = /** @type {HTMLElement} */ (document.getElementById("grid"));
    sheet.scrollTop = sheet.scrollHeight;
    return {
      // A person can scroll the sheet only if its overflow is not hidden.
      scrolls: getComputedStyle(sheet).overflowY,
      bottom: grid.getBoundingClientRect().bottom - sheet.getBoundingClientRect().bottom,
      top: sheet.scrollTop,
    };
  });
  expect(below.scrolls).toBe("auto");
  expect(below.bottom).toBeLessThanOrEqual(0);
  expect(below.top).toBeGreaterThan(0);
});

test("in a narrow window a 500 by 500 grid can be scrolled to each edge", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 600 });
  for (const id of ["width", "height"]) {
    await page.locator(`#${id}`).fill("500");
    await page.locator(`#${id}`).press("Enter");
  }
  const edges = await page.evaluate(() => {
    const sheet = /** @type {HTMLElement} */ (document.getElementById("sheet"));
    const grid = /** @type {HTMLElement} */ (document.getElementById("grid"));
    const beyond = () => {
      const g = grid.getBoundingClientRect();
      const s = sheet.getBoundingClientRect();
      return {
        top: s.top - g.top,
        left: s.left - g.left,
        bottom: g.bottom - s.bottom,
        right: g.right - s.right,
      };
    };
    sheet.scrollTo(0, 0);
    const start = beyond();
    sheet.scrollTo(sheet.scrollWidth, sheet.scrollHeight);
    return { start, end: beyond() };
  });
  expect(edges.start.top).toBeLessThanOrEqual(0);
  expect(edges.start.left).toBeLessThanOrEqual(0);
  expect(edges.end.bottom).toBeLessThanOrEqual(0);
  expect(edges.end.right).toBeLessThanOrEqual(0);
});

test("a message shows at the foot of the room shown after the sheet is scrolled", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 560 });
  await page.locator("#height").fill("500");
  await page.locator("#height").press("Enter");
  await page.evaluate(() => {
    const sheet = /** @type {HTMLElement} */ (document.getElementById("sheet"));
    sheet.scrollTop = sheet.scrollHeight;
    /** @type {any} */ (document.getElementById("message")).textContent =
      "The Glider does not fit there: part of it would be outside.";
  });
  await expect(page.locator("#message")).toBeInViewport({ ratio: 1 });
  const gap = await page.evaluate(() => {
    const rect = (selector) => document.querySelector(selector).getBoundingClientRect();
    return rect("#sheet").bottom - rect("#message").bottom;
  });
  expect(gap).toBeGreaterThanOrEqual(0);
  expect(gap).toBeLessThan(20);
});

test("in a window 320 wide the play buttons stay inside it", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  const over = await page.evaluate(
    () =>
      /** @type {HTMLElement} */ (
        document.getElementById("clear")
      ).getBoundingClientRect().right - innerWidth,
  );
  expect(over).toBeLessThanOrEqual(0);
});

test("in a narrow window the bar and the cells text stay in view", async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 900 });
  await expect(page.getByRole("button", { name: "Clear" })).toBeInViewport({ ratio: 1 });
  await page.getByText("Cells as text").click();
  await expect(page.getByLabel(/per line/)).toBeInViewport({ ratio: 1 });
  const box = await page.evaluate(() => {
    const rect = (selector) => document.querySelector(selector).getBoundingClientRect();
    return {
      barHeight: rect(".bar").height,
      scroll: document.documentElement.scrollWidth - innerWidth,
    };
  });
  expect(box.barHeight).toBeLessThan(150);
  expect(box.scroll).toBeLessThanOrEqual(0);
});

test("a pattern's outline is not hidden under the empty grid's hint", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Glider", exact: true }).click();
  const middle = await cellPoint(page, 25, 25);
  await page.mouse.move(middle.x, middle.y);
  await expect(page.getByText("Draw cells here, or drag in a pattern")).toBeHidden();
});
