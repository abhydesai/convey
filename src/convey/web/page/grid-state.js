// The page's state and each change to it, as functions that return a new state.
// Cells are kept as "x,y" strings in a Set. Every change to the cells gets a new
// version, so an answer from the server for older cells can be spotted and dropped.

let lastVersion = 0;

/** Return the key of the cell at x, y. */
export function cellKey(x, y) {
  return `${x},${y}`;
}

/** Return a copy of the state with new cells and a new version. */
function withCells(state, cells, changes) {
  lastVersion += 1;
  return { ...state, ...changes, cells, version: lastVersion };
}

/** Return the state after an edit: the cells shown become the start, at generation 0. */
function edited(state, cells, changes = {}) {
  const start = { start: cells, generation: 0, bornOutside: false };
  return withCells(state, cells, { ...changes, ...start });
}

// Create an empty grid of the given size, to run for `generations` generations.
export function createState(width, height, generations) {
  const cells = new Set();
  return withCells({ width, height, generations }, cells, {
    start: cells,
    generation: 0,
    bornOutside: false,
  });
}

// Switch one cell between alive and dead.
export function toggleCell(state, x, y) {
  const cells = new Set(state.cells);
  const key = cellKey(x, y);
  if (cells.has(key)) cells.delete(key);
  else cells.add(key);
  return edited(state, cells);
}

// Set one cell alive or dead, as a drag paints it; an unchanged cell keeps the state.
export function paintCell(state, x, y, alive) {
  return paintCells(state, [[x, y]], alive);
}

// Set the [x, y] cells given alive or dead, with one copy of the cells for them all.
// When none of them changes, the state is kept as it is.
export function paintCells(state, pairs, alive) {
  const keys = pairs.map(([x, y]) => cellKey(x, y));
  if (keys.every((key) => state.cells.has(key) === alive)) return state;
  const cells = new Set(state.cells);
  for (const key of keys) {
    if (alive) cells.add(key);
    else cells.delete(key);
  }
  return edited(state, cells);
}

// Empty the grid.
export function clearCells(state) {
  return edited(state, new Set());
}

// Replace the grid's cells with the [x, y] pairs given.
export function replaceCells(state, pairs) {
  return edited(state, new Set(pairs.map(([x, y]) => cellKey(x, y))));
}

// Return a pattern's [x, y] cells moved so its top-left corner is at the cell [x, y].
export function placedCells(pattern, [x, y]) {
  return pattern.map(([px, py]) => [x + px, y + py]);
}

// Return whether every one of the [x, y] cells lies inside the grid.
export function insideGrid(state, pairs) {
  return pairs.every(([x, y]) => x >= 0 && y >= 0 && x < state.width && y < state.height);
}

// Add a pattern's cells with its top-left corner at the cell given, removing none. It
// is an edit even when all of them were alive already. A pattern with any cell outside
// the grid is not placed, and null is returned.
export function placePattern(state, pattern, cell) {
  const pairs = placedCells(pattern, cell);
  if (!insideGrid(state, pairs)) return null;
  const cells = new Set(state.cells);
  for (const [x, y] of pairs) cells.add(cellKey(x, y));
  return edited(state, cells);
}

// Change the grid's size; return the new state and how many cells were outside it.
export function resizeGrid(state, width, height) {
  const kept = cellList(state).filter(([x, y]) => x < width && y < height);
  const next = replaceCells({ ...state, width, height }, kept);
  return { state: next, removed: state.cells.size - kept.length };
}

// Show the next generation's cells, as the server answered them. Once a birth outside
// the grid is dropped, `bornOutside` stays true until a reset or an edit.
export function applyGeneration(state, pairs, bornOutside) {
  const cells = new Set(pairs.map(([x, y]) => cellKey(x, y)));
  return withCells(state, cells, {
    generation: state.generation + 1,
    bornOutside: state.bornOutside || bornOutside,
  });
}

// Change the number of generations a run goes to; the cells stay as they are.
export function setGenerations(state, generations) {
  return { ...state, generations };
}

// Return to the starting cells at generation 0.
export function resetToStart(state) {
  return withCells(state, state.start, { generation: 0, bornOutside: false });
}

// Return the cells as [x, y] pairs, sorted by x and then by y.
export function cellList(state) {
  return [...state.cells]
    .map((key) => key.split(",").map(Number))
    .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
}
