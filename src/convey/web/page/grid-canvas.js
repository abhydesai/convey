// Drawing the grid on one canvas, and turning a pointer position into a cell.

// Grid lines are drawn only when a cell is at least this many pixels wide.
const SMALLEST_CELL_WITH_LINES = 4;

// Fit the grid in the room given, at the largest whole number of pixels per cell.
export function fitGrid(width, height, roomWidth, roomHeight) {
  const fitting = Math.floor(Math.min(roomWidth / width, roomHeight / height));
  const cellSize = Math.max(1, fitting);
  return {
    width,
    height,
    cellSize,
    pixelWidth: width * cellSize,
    pixelHeight: height * cellSize,
  };
}

// Return the [x, y] cell under a point in the canvas's pixels, or null outside it.
export function cellAt(fit, px, py) {
  const x = Math.floor(px / fit.cellSize);
  const y = Math.floor(py / fit.cellSize);
  if (x < 0 || y < 0 || x >= fit.width || y >= fit.height) return null;
  return [x, y];
}

// Return every cell the straight line between two cells' centres passes through,
// both ends included, as a path in which each cell shares a side with the one before.
// Where the line passes exactly through a corner, the path crosses the y border first,
// walking from the end with the smaller x (then smaller y), so a drag and its reverse
// cover the same cells.
export function cellsOnLine(from, to) {
  const [x0, y0] = from;
  const [x1, y1] = to;
  if (x1 < x0 || (x1 === x0 && y1 < y0)) return cellsOnLine(to, from).reverse();
  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const sx = Math.sign(x1 - x0);
  const sy = Math.sign(y1 - y0);
  let [x, y] = [x0, y0];
  const cells = [[x, y]];
  // ix and iy count the cell borders crossed in x and y. The next border in x lies
  // (1 + 2 ix) / 2dx along the line and the next in y (1 + 2 iy) / 2dy; cross the
  // nearer one, compared without division.
  for (let ix = 0, iy = 0; ix < dx || iy < dy;) {
    if ((1 + 2 * ix) * dy < (1 + 2 * iy) * dx) {
      x += sx;
      ix += 1;
    } else {
      y += sy;
      iy += 1;
    }
    cells.push([x, y]);
  }
  return cells;
}

// Draw the paper, the grid lines and the alive cells, scaled for the screen's pixels.
export function drawGrid(context, fit, cells, colors, pixelRatio) {
  const size = fit.cellSize;
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  context.fillStyle = colors.paper;
  context.fillRect(0, 0, fit.pixelWidth, fit.pixelHeight);
  if (size >= SMALLEST_CELL_WITH_LINES) {
    context.strokeStyle = colors.line;
    context.lineWidth = 1 / pixelRatio;
    context.beginPath();
    for (let x = 0; x <= fit.width; x++) {
      context.moveTo(x * size, 0);
      context.lineTo(x * size, fit.pixelHeight);
    }
    for (let y = 0; y <= fit.height; y++) {
      context.moveTo(0, y * size);
      context.lineTo(fit.pixelWidth, y * size);
    }
    context.stroke();
  }
  context.fillStyle = colors.ink;
  for (const key of cells) {
    const [x, y] = key.split(",").map(Number);
    context.fillRect(x * size, y * size, size, size);
  }
}

// Draw the outline of a pattern's [x, y] cells over the grid: solid in the `fits`
// colour when the pattern fits, and dashed in the `misfits` colour when it does not.
// Cells too small for a line inside them are filled in the colour instead.
export function drawOutline(context, fit, cells, fits, colors, pixelRatio) {
  const size = fit.cellSize;
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  if (size < SMALLEST_CELL_WITH_LINES) {
    context.fillStyle = fits ? colors.fits : colors.misfits;
    for (const [x, y] of cells) context.fillRect(x * size, y * size, size, size);
    return;
  }
  const width = size / 5;
  context.strokeStyle = fits ? colors.fits : colors.misfits;
  context.lineWidth = width;
  context.setLineDash(fits ? [] : [Math.max(2, size / 3)]);
  for (const [x, y] of cells) {
    context.strokeRect(
      x * size + width / 2,
      y * size + width / 2,
      size - width,
      size - width,
    );
  }
  context.setLineDash([]);
}
