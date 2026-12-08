// Helpers shared by the page's Playwright tests: reading the cells drawn and pointing
// at a cell.

/** Return the alive cells drawn on the canvas, read from its pixels, sorted. */
export async function shownCells(page) {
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
export async function cellPoint(page, x, y) {
  const box = await page.locator("#grid").boundingBox();
  const size = box.width / Number(await page.locator("#width").inputValue());
  return { x: box.x + (x + 0.5) * size, y: box.y + (y + 0.5) * size };
}

/** Click the centre of the cell at x, y. */
export async function clickCell(page, x, y) {
  const point = await cellPoint(page, x, y);
  await page.mouse.click(point.x, point.y);
}
