// Connecting the page's controls to the modules: the setting inputs, drawing on the
// grid, the palette, the cells text, the counters, the edge notice, Step, Go, Reset and
// Clear. Playwright's tests in tests/e2e cover this file.
//
// The setting inputs' checks and the handling of a failed request cover the normal ways
// they go wrong (a number out of range, text that is not a number, a server that
// refused or stopped); this is not an adversarial setting, and they do not try to
// cover every possible input.
import { cellAt, cellsOnLine, drawGrid, drawOutline, fitGrid } from "./grid-canvas.js";
import {
  applyGeneration,
  cellKey,
  cellList,
  clearCells,
  createState,
  insideGrid,
  paintCells,
  placedCells,
  placePattern,
  resetToStart,
  resizeGrid,
  setGenerations,
  toggleCell,
} from "./grid-state.js";
import { createCellsText, downloadText } from "./cells-text.js";
import {
  fetchNextGeneration,
  fetchReadCells,
  fetchSetup,
  fetchWriteCells,
} from "./life-server.js";
import { createPalette } from "./pattern-palette.js";
import { createRunLoop } from "./run-loop.js";

/** Return the element with the id, typed as the caller expects. */
function byId(id) {
  return /** @type {any} */ (document.getElementById(id));
}

const sheet = byId("sheet");
const layout = /** @type {HTMLElement} */ (sheet.closest(".layout"));
// The width, the same as in page.css, under which the rail moves below the grid.
const RAIL_BELOW = "(max-width: 64rem)";
const canvas = /** @type {HTMLCanvasElement} */ (byId("grid"));
const context = /** @type {CanvasRenderingContext2D} */ (canvas.getContext("2d"));
const buttons = {
  go: byId("go"),
  step: byId("step"),
  reset: byId("reset"),
  clear: byId("clear"),
};
const names = ["width", "height", "generations", "speed"];
const inputs = Object.fromEntries(names.map((name) => [name, byId(name)]));
const labels = {
  width: "width",
  height: "height",
  generations: "number of generations, N,",
  speed: "speed",
};
const message = byId("message");

let limits;
let state;
let fit;
let speed;
let stepping = false;
// The generation the last Go started from, to tell a run that died from one that had
// no alive cells to start with.
let wentFrom = 0;
let palette;
let cellsText;
// The cells of the outline of a pattern being placed, or null when there is none.
let outlined = null;
const loop = createRunLoop({
  current: () => state,
  show,
  fetchNext: fetchNextGeneration,
  speed: () => speed,
  now: () => performance.now(),
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  stopped: (error) => {
    if (error) say(`The run stopped: ${reason(error)}`);
    else if (state.cells.size === 0) say(noCellsLeft());
    show(state);
  },
});
// The drag in progress: whether one is, the pointer making it, the state its cells are
// painted with, and the last cell it passed, which `lastInside` says is not current
// while the pointer is outside the grid. Other pointers are ignored during a drag.
let dragging = false;
let dragPointer = 0;
let dragAlive = false;
let lastCell = [0, 0];
let lastInside = false;

/** Show a message under the grid, or none, and clear the one in the cells text panel. */
function say(text) {
  message.textContent = text;
  byId("cells-message").textContent = "";
}

/** Return why a run ended, or did not start, with no cell alive. */
function noCellsLeft() {
  if (state.generation === wentFrom) return "There are no alive cells to run.";
  return `The run stopped at generation ${state.generation}: no cell is left alive.`;
}

/** Return the grid colours from the page's stylesheet, light or dark. */
function colors() {
  const style = getComputedStyle(document.documentElement);
  const read = (name) => style.getPropertyValue(name).trim();
  return {
    paper: read("--paper"),
    line: read("--line"),
    ink: read("--cell"),
    fits: read("--focus"),
    misfits: read("--warning"),
  };
}

/** Return what went wrong, from an Error thrown by a request. */
function reason(error) {
  return error instanceof Error ? error.message : String(error);
}

/** Fit the canvas to the room the window leaves beside the rail and draw the cells.
 * The sheet's column is as wide as the canvas, so the room is measured from the
 * window, not from the sheet. */
function draw() {
  const style = getComputedStyle(sheet);
  const beside = matchMedia(RAIL_BELOW).matches ? 0 : byId("rail").offsetWidth;
  const roomWidth = layout.clientWidth - beside - parseFloat(style.paddingInline) * 2;
  const roomHeight = sheet.clientHeight - parseFloat(style.paddingBlock) * 2;
  fit = fitGrid(state.width, state.height, roomWidth, roomHeight);
  const ratio = window.devicePixelRatio || 1;
  canvas.style.width = `${fit.pixelWidth}px`;
  canvas.style.height = `${fit.pixelHeight}px`;
  canvas.width = Math.round(fit.pixelWidth * ratio);
  canvas.height = Math.round(fit.pixelHeight * ratio);
  const shades = colors();
  drawGrid(context, fit, state.cells, shades, ratio);
  // An empty grid at generation 0 says how to start, unless a pattern's outline is on
  // it, which the words would cover.
  byId("empty-hint").hidden =
    state.cells.size > 0 || state.generation > 0 || outlined !== null;
  if (outlined !== null) {
    drawOutline(context, fit, outlined, insideGrid(state, outlined), shades, ratio);
  }
}

/** Show the outline of a pattern with its top-left corner at the cell, or none. */
function outline(pattern, cell) {
  const next =
    pattern === null || cell === null ? null : placedCells(pattern.cells, cell);
  // The grid is redrawn only when the outline moves to another cell.
  if (JSON.stringify(next) === JSON.stringify(outlined)) return;
  outlined = next;
  draw();
}

/** Place a pattern at the cell, or say that it does not fit; return whether it did. */
function place(pattern, cell) {
  const next = placePattern(state, pattern.cells, cell);
  const outside = `The ${pattern.name} does not fit there: part of it would be outside.`;
  say(next === null ? outside : "");
  if (next !== null) show(next);
  return next !== null;
}

/** Show the state: the grid, the counters and which buttons work. */
function show(next) {
  state = next;
  draw();
  byId("generation-counter").value = `${state.generation} of ${state.generations}`;
  byId("alive-counter").value = String(state.cells.size);
  const running = loop.isRunning();
  const atEnd = state.generation >= state.generations;
  buttons.go.textContent = running ? "Pause" : "Go";
  // A paused run's request still out holds Go and Step until it is answered.
  const busy = stepping || loop.isWaiting();
  buttons.go.disabled = !running && (busy || atEnd);
  buttons.step.disabled = running || busy || atEnd;
  buttons.reset.disabled = false;
  buttons.clear.disabled = false;
  // Edits are disabled while a run is going.
  inputs.width.disabled = running;
  inputs.height.disabled = running;
  palette?.setEnabled(!running);
  cellsText?.setEnabled(!running);
  cellsText?.refresh();
  byId("edge-notice").hidden = !state.bornOutside;
}

/** Return the cell under a pointer event, or null when it is outside the grid. */
function cellUnder(event) {
  const box = canvas.getBoundingClientRect();
  return cellAt(fit, event.clientX - box.left, event.clientY - box.top);
}

function startDrag(event) {
  const cell = cellUnder(event);
  if (cell === null || event.button !== 0 || dragging || loop.isRunning()) return;
  if (palette.placePicked(cell)) return;
  canvas.setPointerCapture(event.pointerId);
  say("");
  const next = toggleCell(state, cell[0], cell[1]);
  [dragging, dragPointer] = [true, event.pointerId];
  dragAlive = next.cells.has(cellKey(cell[0], cell[1]));
  [lastCell, lastInside] = [cell, true];
  show(next);
}

function continueDrag(event) {
  if (!dragging || event.pointerId !== dragPointer) return;
  const cell = cellUnder(event);
  if (cell === null) {
    lastInside = false;
    return;
  }
  if (lastInside && cell[0] === lastCell[0] && cell[1] === lastCell[1]) return;
  // Coming back into the grid, the line starts again at the cell the pointer entered.
  const passed = lastInside ? cellsOnLine(lastCell, cell).slice(1) : [cell];
  [lastCell, lastInside] = [cell, true];
  show(paintCells(state, passed, dragAlive));
}

function endDrag(event) {
  if (event.pointerId === dragPointer) dragging = false;
}

/** Return whether an answer for the `sent` state may still be shown. */
function mayShowAnswer(sent) {
  return state.version === sent.version && state.generation < state.generations;
}

/** Ask the server for the next generation; drop the answer if the cells changed. */
async function step() {
  const sent = state;
  stepping = true;
  say("");
  show(state);
  try {
    const answer = await fetchNextGeneration(sent.width, sent.height, cellList(sent));
    stepping = false;
    // An edit, or N lowered to the generation shown, since the request drops the answer.
    if (mayShowAnswer(sent)) {
      show(applyGeneration(state, answer.cells, answer.born_outside));
    } else {
      show(state);
    }
  } catch (error) {
    stepping = false;
    // A failure for cells edited since the request changes nothing, as an answer would.
    // One after N was lowered to the generation shown is still reported.
    if (state.version === sent.version) {
      say(`The next generation could not be computed: ${reason(error)}`);
    }
    show(state);
  }
}

/** Return the setting's input as a whole number inside its limits, or refuse it with a
 * message, put back the value `shown`, and return null. */
function readSetting(name, shown) {
  const { smallest, largest } = limits[name];
  const value = Number(inputs[name].value);
  if (Number.isInteger(value) && value >= smallest && value <= largest) return value;
  const range = `from ${smallest} to ${largest}`;
  say(`The ${labels[name]} must be a whole number ${range}.`);
  inputs[name].value = String(shown);
  return null;
}

/** Apply a changed width or height, or refuse it. */
function changeSize(name) {
  const value = readSetting(name, state[name]);
  if (value === null || value === state[name]) return;
  const size = { width: state.width, height: state.height, [name]: value };
  const { state: next, removed } = resizeGrid(state, size.width, size.height);
  const cells = removed === 1 ? "cell was" : "cells were";
  say(removed === 0 ? "" : `${removed} alive ${cells} outside the new size and removed.`);
  show(next);
}

/** Apply a changed N, or refuse it, as when it is below the generation shown. */
function changeGenerations() {
  const value = readSetting("generations", state.generations);
  if (value === null) return;
  if (value < state.generation) {
    say(`N cannot be below the generation shown, ${state.generation}.`);
    inputs.generations.value = String(state.generations);
    return;
  }
  say("");
  show(setGenerations(state, value));
}

/** Apply a changed speed, or refuse it; a run going takes it from its next wait. */
function changeSpeed() {
  const value = readSetting("speed", speed);
  if (value === null) return;
  say("");
  speed = value;
}

/** Go when stopped, and Pause when running. */
function goOrPause() {
  say("");
  if (loop.isRunning()) loop.pause();
  else {
    // A drag started before Go stops painting: edits are disabled while a run goes.
    if (dragging && canvas.hasPointerCapture(dragPointer)) {
      canvas.releasePointerCapture(dragPointer);
    }
    dragging = false;
    wentFrom = state.generation;
    loop.go();
  }
  show(state);
}

/** Stop a run, if one is going, and show the state that `change` makes. */
function stopAndShow(change) {
  loop.pause();
  say("");
  show(change(state));
}

async function start() {
  let patterns;
  try {
    ({ limits, patterns } = await fetchSetup());
  } catch (error) {
    say(`The page could not start: ${reason(error)}`);
    return;
  }
  for (const name of names) {
    inputs[name].min = limits[name].smallest;
    inputs[name].max = limits[name].largest;
    inputs[name].value = limits[name].start;
  }
  speed = limits.speed.start;
  cellsText = createCellsText(
    {
      panel: byId("cells-text"),
      box: byId("cells-box"),
      file: byId("cells-file"),
      open: byId("open-file"),
      apply: byId("apply"),
      saveFile: byId("save-file"),
      saveStart: byId("save-start"),
      note: byId("cells-message"),
    },
    {
      state: () => state,
      show,
      say,
      editable: () => !loop.isRunning(),
      readCells: fetchReadCells,
      writeCells: fetchWriteCells,
      download: downloadText,
    },
  );
  palette = createPalette(byId("patterns"), patterns, canvas, {
    cellUnder,
    outline,
    place,
    editable: () => !loop.isRunning(),
  });
  inputs.width.addEventListener("change", () => changeSize("width"));
  inputs.height.addEventListener("change", () => changeSize("height"));
  inputs.generations.addEventListener("change", changeGenerations);
  inputs.speed.addEventListener("change", changeSpeed);
  show(createState(limits.width.start, limits.height.start, limits.generations.start));
  canvas.addEventListener("pointerdown", startDrag);
  canvas.addEventListener("pointermove", continueDrag);
  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", endDrag);
  // Capture can also end without either, as when the window loses focus mid-drag.
  canvas.addEventListener("lostpointercapture", endDrag);
  buttons.step.addEventListener("click", step);
  buttons.go.addEventListener("click", goOrPause);
  buttons.reset.addEventListener("click", () => stopAndShow(resetToStart));
  buttons.clear.addEventListener("click", () => stopAndShow(clearCells));
  // The sheet's room also changes when its scrollbars come or go.
  const resized = new ResizeObserver(() => show(state));
  resized.observe(layout);
  resized.observe(sheet);
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () =>
    show(state),
  );
}

start();
