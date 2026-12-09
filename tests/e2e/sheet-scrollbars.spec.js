// The grid's size in a browser whose scrollbars take room. Playwright hides scrollbars
// unless the browser is started without that flag, which is set for a whole file.
import { expect, test } from "@playwright/test";

test.use({ launchOptions: { ignoreDefaultArgs: ["--hide-scrollbars"] } });

/** Make the grid `size` by `size`, the width last: the scrollbar along the foot, which
 * takes height from the grid, is there until the width is small. */
async function setSize(page, size) {
  for (const id of ["height", "width"]) {
    await page.locator(`#${id}`).fill(size);
    await page.locator(`#${id}`).press("Enter");
  }
}

test("in a narrow window a grid made small after it scrolled fills its room", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 600 });
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Step" })).toBeEnabled();
  // A styled scrollbar takes room on every system, also where the usual one does not.
  await page.addStyleTag({
    content: "#sheet::-webkit-scrollbar { width: 15px; height: 15px; }",
  });
  const gridWidth = () => page.locator("#grid").evaluate((grid) => grid.clientWidth);
  const before = await gridWidth();
  await setSize(page, "500");
  const barRoom = await page
    .locator("#sheet")
    .evaluate(
      (/** @type {HTMLElement} */ sheet) => sheet.offsetHeight - sheet.clientHeight,
    );
  expect(barRoom).toBe(15);
  await setSize(page, "50");
  await expect.poll(gridWidth).toBe(before);
});
