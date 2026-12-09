// The page's run controls in a browser: Go to N, Pause, Reset, Clear, and the N input.
import { expect, test } from "@playwright/test";
import { cellPoint, clickCell, shownCells } from "./canvas-cells.js";

/** Set a setting's input and confirm it, as a person does with Enter. */
async function setInput(page, id, value) {
  await page.locator(`#${id}`).fill(value);
  await page.locator(`#${id}`).press("Enter");
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Go", exact: true })).toBeEnabled();
  for (const x of [4, 5, 6]) await clickCell(page, x, 5);
});

test("Go runs to generation N and stops there", async ({ page }) => {
  await setInput(page, "generations", "6");
  await setInput(page, "speed", "60");
  await page.getByRole("button", { name: "Go", exact: true }).click();
  await expect(page.locator("#generation-counter")).toHaveText("6 of 6");
  await expect(page.getByRole("button", { name: "Go", exact: true })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Step" })).toBeDisabled();
  await expect(page.locator("#alive-counter")).toHaveText("3");
});

test("Pause stops the run, and Reset returns to the starting cells", async ({ page }) => {
  await setInput(page, "speed", "2");
  await page.getByRole("button", { name: "Go", exact: true }).click();
  await expect(page.locator("#generation-counter")).not.toHaveText("0 of 100");
  await page.getByRole("button", { name: "Pause" }).click();
  await expect(page.getByRole("button", { name: "Go", exact: true })).toBeEnabled();
  const paused = await page.locator("#generation-counter").textContent();
  await page.waitForTimeout(700);
  await expect(page.locator("#generation-counter")).toHaveText(paused ?? "");
  await page.getByRole("button", { name: "Reset" }).click();
  await expect(page.locator("#generation-counter")).toHaveText("0 of 100");
  expect(await shownCells(page)).toEqual([
    [4, 5],
    [5, 5],
    [6, 5],
  ]);
});

test("Reset after an odd generation restores the starting cells", async ({ page }) => {
  await page.getByRole("button", { name: "Step" }).click();
  await expect(page.locator("#generation-counter")).toHaveText("1 of 100");
  await page.getByRole("button", { name: "Reset" }).click();
  await expect(page.locator("#generation-counter")).toHaveText("0 of 100");
  expect(await shownCells(page)).toEqual([
    [4, 5],
    [5, 5],
    [6, 5],
  ]);
});

test("N lowered to the generation shown while Step is out drops the answer", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Step" }).click();
  await expect(page.locator("#generation-counter")).toHaveText("1 of 100");
  // The second request is held here until N has been lowered.
  const held = [];
  await page.route("**/api/next-generation", (route) => held.push(route));
  await page.getByRole("button", { name: "Step" }).click();
  await expect.poll(() => held.length).toBe(1);
  await setInput(page, "generations", "1");
  const finished = page.waitForEvent("requestfinished");
  await held[0].fulfill({ json: { cells: [[7, 3]], born_outside: false } });
  await finished;
  // Two frames give the page time to handle the answer before the checks.
  for (let i = 0; i < 2; i++) {
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(done)));
  }
  await expect(page.locator("#generation-counter")).toHaveText("1 of 1");
  expect(await shownCells(page)).toEqual([
    [5, 4],
    [5, 5],
    [5, 6],
  ]);
});

test("N raised while Step is out keeps the answer", async ({ page }) => {
  await page.getByRole("button", { name: "Step" }).click();
  await expect(page.locator("#generation-counter")).toHaveText("1 of 100");
  const held = [];
  await page.route("**/api/next-generation", (route) => held.push(route));
  await page.getByRole("button", { name: "Step" }).click();
  await expect.poll(() => held.length).toBe(1);
  await setInput(page, "generations", "5");
  await held[0].fulfill({ json: { cells: [[7, 3]], born_outside: false } });
  await expect(page.locator("#generation-counter")).toHaveText("2 of 5");
  expect(await shownCells(page)).toEqual([[7, 3]]);
});

test("a Step that fails after N was lowered to the generation shown says so", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Step" }).click();
  await expect(page.locator("#generation-counter")).toHaveText("1 of 100");
  const held = [];
  await page.route("**/api/next-generation", (route) => held.push(route));
  await page.getByRole("button", { name: "Step" }).click();
  await expect.poll(() => held.length).toBe(1);
  await setInput(page, "generations", "1");
  await held[0].fulfill({ status: 500, json: { error: "Something broke." } });
  await expect(page.locator("#message")).toContainText("Something broke.");
  await expect(page.locator("#generation-counter")).toHaveText("1 of 1");
});

test("Go shows Pause at once, and an answer after Reset changes nothing", async ({
  page,
}) => {
  // The request is held here until Reset has been clicked.
  const held = [];
  await page.route("**/api/next-generation", (route) => held.push(route));
  await page.getByRole("button", { name: "Go", exact: true }).click();
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
  await expect(page.locator("#width")).toBeDisabled();
  await expect.poll(() => held.length).toBe(1);
  await page.getByRole("button", { name: "Reset" }).click();
  await expect(page.getByRole("button", { name: "Go", exact: true })).toBeDisabled();
  await held[0].fulfill({ json: { cells: [[7, 3]], born_outside: false } });
  await expect(page.getByRole("button", { name: "Go", exact: true })).toBeEnabled();
  await expect(page.locator("#generation-counter")).toHaveText("0 of 100");
  await expect(page.locator("#alive-counter")).toHaveText("3");
});

test("Clear during a run stops it and empties the grid", async ({ page }) => {
  await setInput(page, "speed", "2");
  await page.getByRole("button", { name: "Go", exact: true }).click();
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
  await page.getByRole("button", { name: "Clear" }).click();
  await expect(page.getByRole("button", { name: "Go", exact: true })).toBeVisible();
  await expect(page.locator("#alive-counter")).toHaveText("0");
  await expect(page.locator("#generation-counter")).toHaveText("0 of 100");
});

test("an N below the generation shown, or outside the limits, is refused", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Step" }).click();
  await page.getByRole("button", { name: "Step" }).click();
  await expect(page.locator("#generation-counter")).toHaveText("2 of 100");
  await setInput(page, "generations", "1");
  await expect(page.locator("#message")).toContainText("below the generation shown, 2");
  await expect(page.locator("#generations")).toHaveValue("100");
  await setInput(page, "speed", "61");
  await expect(page.locator("#message")).toContainText("from 1 to 60");
  await setInput(page, "generations", "2");
  await expect(page.locator("#generation-counter")).toHaveText("2 of 2");
});

test("a drag started before Go stops painting once the run starts", async ({ page }) => {
  await setInput(page, "speed", "1");
  const from = await cellPoint(page, 20, 20);
  const to = await cellPoint(page, 25, 20);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.getByRole("button", { name: "Go", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
  await page.mouse.move(to.x, to.y, { steps: 3 });
  await page.mouse.up();
  // The blinker far away never reaches row 20, so any cell there was painted.
  const painted = (await shownCells(page)).filter(([x, y]) => y === 20 && x > 20);
  expect(painted).toEqual([]);
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
});

test("a run stops at the generation where no cell is left alive", async ({ page }) => {
  await page.getByRole("button", { name: "Clear" }).click();
  // One cell alone has no neighbours, so it dies in the first generation.
  await clickCell(page, 4, 5);
  await setInput(page, "speed", "60");
  await page.getByRole("button", { name: "Go", exact: true }).click();
  await expect(page.locator("#message")).toHaveText(
    "The run stopped at generation 1: no cell is left alive.",
  );
  await expect(page.locator("#generation-counter")).toHaveText("1 of 100");
  await expect(page.getByRole("button", { name: "Go", exact: true })).toBeEnabled();
});

test("Go with no alive cells says so, also after a run that died", async ({ page }) => {
  await page.getByRole("button", { name: "Clear" }).click();
  await page.getByRole("button", { name: "Go", exact: true }).click();
  await expect(page.locator("#message")).toHaveText("There are no alive cells to run.");
  await clickCell(page, 4, 5);
  await page.getByRole("button", { name: "Go", exact: true }).click();
  await expect(page.locator("#message")).toContainText("stopped at generation 1");
  await page.getByRole("button", { name: "Go", exact: true }).click();
  await expect(page.locator("#message")).toHaveText("There are no alive cells to run.");
});
