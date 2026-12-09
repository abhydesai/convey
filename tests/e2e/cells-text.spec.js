// The cells text and the edge notice in a browser: the page's text matches what the
// conway command prints, bad text shows the command's message, and a glider run into
// the edge shows the notice.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { shownCells } from "./canvas-cells.js";

const glider = "(10, 11)\n(11, 12)\n(12, 10)\n(12, 11)\n(12, 12)\n";

/** Set a setting's input and confirm it, as a person does with Enter. */
async function setInput(page, id, value) {
  await page.locator(`#${id}`).fill(value);
  await page.locator(`#${id}`).press("Enter");
}

/** Put the text in the box and load it. */
async function loadText(page, text) {
  await page.getByLabel(/per line/).fill(text);
  await page.getByRole("button", { name: "Load", exact: true }).click();
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Step" })).toBeEnabled();
  // The cells text is closed when the page opens.
  await page.getByText("Cells as text").click();
  // These tests use cells up to 99, so the grid is made 100 by 100.
  for (const id of ["width", "height"]) {
    await page.locator(`#${id}`).fill("100");
    await page.locator(`#${id}`).press("Enter");
  }
});

test("a loaded glider run to N of 8 saves what conway --generations 8 prints", async ({
  page,
}) => {
  await loadText(page, glider);
  await expect(page.locator("#alive-counter")).toHaveText("5");
  await setInput(page, "generations", "8");
  await setInput(page, "speed", "60");
  await page.getByRole("button", { name: "Go", exact: true }).click();
  await expect(page.locator("#generation-counter")).toHaveText("8 of 8");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  const printed = execFileSync("uv", ["run", "conway", "--generations", "8"], {
    input: glider,
    encoding: "utf8",
  });
  await expect(page.getByLabel(/per line/)).toHaveValue(printed);
});

test("bad text shows the command's message and loads nothing", async ({ page }) => {
  await loadText(page, "(1, 2)\nnot a cell\n");
  await expect(page.locator("#cells-message")).toContainText(
    "line 2: not a cell in the (x, y) form: not a cell",
  );
  await expect(page.locator("#alive-counter")).toHaveText("0");
  await loadText(page, "(1, 2)\n(100, 3)\n");
  await expect(page.locator("#cells-message")).toContainText(
    "(100, 3) is outside the grid",
  );
  await expect(page.locator("#alive-counter")).toHaveText("0");
});

test("on a small screen the open panel does not cover its own message", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 480 });
  await loadText(page, "(1, 2)\nnot a cell\n");
  const note = page.locator("#cells-message");
  await expect(note).toContainText("not a cell in the (x, y) form");
  await note.scrollIntoViewIfNeeded();
  const covered = await note.evaluate((element) => {
    const box = element.getBoundingClientRect();
    const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    return !element.contains(hit);
  });
  expect(covered).toBe(false);
});

test("a glider run into the edge shows the notice, and Reset hides it", async ({
  page,
}) => {
  await loadText(page, "(95, 96)\n(96, 97)\n(97, 95)\n(97, 96)\n(97, 97)\n");
  await expect(page.locator("#alive-counter")).toHaveText("5");
  await expect(page.locator("#edge-notice")).toBeHidden();
  await setInput(page, "generations", "20");
  await setInput(page, "speed", "60");
  await page.getByRole("button", { name: "Go", exact: true }).click();
  await expect(page.locator("#generation-counter")).toHaveText("20 of 20");
  await expect(page.locator("#edge-notice")).toBeVisible();
  await page.getByRole("button", { name: "Reset" }).click();
  await expect(page.locator("#edge-notice")).toBeHidden();
});

test("Download saves the box as cells.txt, and Open file loads a file", async ({
  page,
}) => {
  await page.getByLabel(/per line/).fill(glider);
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download" }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe("cells.txt");
  expect(readFileSync(await download.path(), "utf8")).toBe(glider);
  await page.locator("#cells-file").setInputFiles({
    name: "blinker.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("(4, 5)\n(5, 5)\n(6, 5)\n"),
  });
  await expect(page.locator("#alive-counter")).toHaveText("3");
  expect(await shownCells(page)).toEqual([
    [4, 5],
    [5, 5],
    [6, 5],
  ]);
});
