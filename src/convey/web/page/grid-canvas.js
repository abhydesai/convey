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

// Return every cell on the straight line from one cell to another, both included.
export function cellsOnLine([x0, y0], [x1, y1]) {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  const cells = [];
  for (let i = 0; i <= steps; i++) {
    const t = steps === 0 ? 0 : i / steps;
    cells.push([Math.round(x0 + (x1 - x0) * t), Math.round(y0 + (y1 - y0) * t)]);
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
