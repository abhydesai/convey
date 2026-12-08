// The page in a browser: drawing, Step, the page's lack of rule code (rule 3), and
// the axe accessibility scan.
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

/** Return the alive cells drawn on the canvas, read from its pixels, sorted. */
async function shownCells(page) {
  return page.evaluate(() => {
    const canvas = /** @type {HTMLCanvasElement} */ (document.getElementById("grid"));
    const width = Number(
      /** @type {HTMLInputElement} */ (document.getElementById("width")).value,
    );
    const height = Number(
      /** @type {HTMLInputElement} */ (document.getElementById("height")).value,
    );
    const context = /** @type {CanvasRenderingContext2D} */ (canvas.getContext("2d"));
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    const probe = /** @type {CanvasRenderingContext2D} */ (
      document.createElement("canvas").getContext("2d")
    );
    const ink = getComputedStyle(document.documentElement).getPropertyValue("--cell");
    probe.fillStyle = ink.trim();
    probe.fillRect(0, 0, 1, 1);
    const inkPixel = probe.getImageData(0, 0, 1, 1).data;
    const scale = canvas.width / width;
    const cells = [];
    for (let x = 0; x < width; x++) {
      for (let y = 0; y < height; y++) {
        const px = Math.floor((x + 0.5) * scale);
        const py = Math.floor((y + 0.5) * scale);
        const at = (py * canvas.width + px) * 4;
        if ([0, 1, 2].every((i) => pixels[at + i] === inkPixel[i])) cells.push([x, y]);
      }
    }
    return cells;
  });
}

/** Return the point on the page at the centre of the cell at x, y. */
async function cellPoint(page, x, y) {
  const box = await page.locator("#grid").boundingBox();
  const size = box.width / Number(await page.locator("#width").inputValue());
  return { x: box.x + (x + 0.5) * size, y: box.y + (y + 0.5) * size };
}

/** Click the centre of the cell at x, y. */
async function clickCell(page, x, y) {
  const point = await cellPoint(page, x, y);
  await page.mouse.click(point.x, point.y);
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  // Step is enabled once the page has its setup from the server and has drawn the grid.
  await expect(page.getByRole("button", { name: "Step" })).toBeEnabled();
  await expect(page.locator("#generation-counter")).toHaveText("0 of 100");
});

test("a click switches a cell between alive and dead", async ({ page }) => {
  await clickCell(page, 3, 7);
  expect(await shownCells(page)).toEqual([[3, 7]]);
  await expect(page.locator("#alive-counter")).toHaveText("1");
  await clickCell(page, 3, 7);
  expect(await shownCells(page)).toEqual([]);
  await expect(page.locator("#alive-counter")).toHaveText("0");
});

test("a drag paints the cells it passes with the first cell's new state", async ({
  page,
}) => {
  const from = await cellPoint(page, 2, 2);
  const to = await cellPoint(page, 8, 2);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 2 });
  await page.mouse.up();
  const row = [2, 3, 4, 5, 6, 7, 8].map((x) => [x, 2]);
  expect(await shownCells(page)).toEqual(row);
});

test("a blinker turns after Step", async ({ page }) => {
  for (const x of [4, 5, 6]) await clickCell(page, x, 5);
  await page.getByRole("button", { name: "Step" }).click();
  await expect(page.locator("#generation-counter")).toHaveText("1 of 100");
  expect(await shownCells(page)).toEqual([
    [5, 4],
    [5, 5],
    [5, 6],
  ]);
});

test("Step shows exactly the cells the server answers (rule 3)", async ({ page }) => {
  await page.route("**/api/next-generation", (route) =>
    route.fulfill({ json: { cells: [[7, 3]], born_outside: false } }),
  );
  for (const x of [4, 5, 6]) await clickCell(page, x, 5);
  await page.getByRole("button", { name: "Step" }).click();
  await expect(page.locator("#generation-counter")).toHaveText("1 of 100");
  expect(await shownCells(page)).toEqual([[7, 3]]);
  await expect(page.locator("#alive-counter")).toHaveText("1");
});

test("an answer for cells edited since the request is dropped", async ({ page }) => {
  // The request is held here until the grid has been edited.
  const held = [];
  await page.route("**/api/next-generation", (route) => held.push(route));
  await clickCell(page, 4, 5);
  await page.getByRole("button", { name: "Step" }).click();
  await expect.poll(() => held.length).toBe(1);
  await expect(page.getByRole("button", { name: "Step" })).toBeDisabled();
  await clickCell(page, 1, 1);
  await held[0].fulfill({ json: { cells: [[7, 3]], born_outside: false } });
  await expect(page.getByRole("button", { name: "Step" })).toBeEnabled();
  await expect(page.locator("#generation-counter")).toHaveText("0 of 100");
  expect(await shownCells(page)).toEqual([
    [1, 1],
    [4, 5],
  ]);
});

test("a failed Step says why and leaves the cells as they were", async ({ page }) => {
  await page.route("**/api/next-generation", (route) =>
    route.fulfill({ status: 500, json: { error: "Something broke." } }),
  );
  await clickCell(page, 4, 5);
  await page.getByRole("button", { name: "Step" }).click();
  await expect(page.locator("#message")).toContainText("Something broke.");
  await expect(page.getByRole("button", { name: "Step" })).toBeEnabled();
  await expect(page.locator("#generation-counter")).toHaveText("0 of 100");
  expect(await shownCells(page)).toEqual([[4, 5]]);
});

test("a drag that leaves the grid paints again only where it comes back", async ({
  page,
}) => {
  const from = await cellPoint(page, 97, 2);
  const to = await cellPoint(page, 98, 40);
  // Two cells' width beyond the grid's right edge, at the rows of the two ends.
  const outsideFrom = await cellPoint(page, 102, 2);
  const outsideTo = await cellPoint(page, 102, 40);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(outsideFrom.x, outsideFrom.y);
  await page.mouse.move(outsideTo.x, outsideTo.y);
  await page.mouse.move(to.x, to.y);
  await page.mouse.up();
  // Each move is one step, so the cells painted are the first and the re-entry one,
  // and none of the edge cells between rows 2 and 40.
  expect(await shownCells(page)).toEqual([
    [97, 2],
    [98, 40],
  ]);
});

test("a size outside the limits is refused; a smaller grid says what it removed", async ({
  page,
}) => {
  await page.locator("#width").fill("5");
  await page.locator("#width").press("Enter");
  await expect(page.locator("#message")).toContainText("from 10 to 500");
  await expect(page.locator("#width")).toHaveValue("100");
  await clickCell(page, 30, 2);
  await clickCell(page, 3, 60);
  await page.locator("#width").fill("20");
  await page.locator("#width").press("Enter");
  await expect(page.locator("#message")).toContainText("1 alive cell was outside");
  await page.locator("#height").fill("50");
  await page.locator("#height").press("Enter");
  await expect(page.locator("#message")).toContainText("1 alive cell was outside");
  await expect(page.locator("#alive-counter")).toHaveText("0");
});

test("the page passes the axe accessibility scan", async ({ page }) => {
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
});
