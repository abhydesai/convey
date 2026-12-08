// Connecting the page's controls to the modules: the size inputs, drawing on the grid,
// the counters and Step. Playwright's tests in tests/e2e cover this file.
//
// The size inputs' checks and the handling of a failed request cover the normal ways
// they go wrong (a number out of range, text that is not a number, a server that
// refused or stopped); this is not an adversarial setting, and they do not try to
// cover every possible input.
import { cellAt, cellsOnLine, drawGrid, fitGrid } from "./grid-canvas.js";
import {
  cellKey,
  cellList,
  createState,
  paintCells,
  resizeGrid,
  toggleCell,
  applyGeneration,
} from "./grid-state.js";
import { fetchNextGeneration, fetchSetup } from "./life-server.js";

/** Return the element with the id, typed as the caller expects. */
function byId(id) {
  return /** @type {any} */ (document.getElementById(id));
}

const sheet = byId("sheet");
const canvas = /** @type {HTMLCanvasElement} */ (byId("grid"));
const context = /** @type {CanvasRenderingContext2D} */ (canvas.getContext("2d"));
const stepButton = byId("step");
const sizeInputs = { width: byId("width"), height: byId("height") };
const message = byId("message");

let limits;
let state;
let fit;
let stepping = false;
// The drag in progress: the state its cells are painted with and the last cell passed,
// or null for `last` while the pointer is outside the grid.
/** @type {{ alive: boolean, last: [number, number] | null } | null} */
let drag = null;

/** Return the grid colours from the page's stylesheet, light or dark. */
function colors() {
  const style = getComputedStyle(document.documentElement);
  const read = (name) => style.getPropertyValue(name).trim();
  return { paper: read("--paper"), line: read("--line"), ink: read("--cell") };
}

/** Return what went wrong, from an Error thrown by a request. */
function reason(error) {
  return error instanceof Error ? error.message : String(error);
}

/** Fit the canvas to the room the sheet gives it and draw the cells. */
function draw() {
  const style = getComputedStyle(sheet);
  const roomWidth = sheet.clientWidth - parseFloat(style.paddingInline) * 2;
  const roomHeight = sheet.clientHeight - parseFloat(style.paddingBlock) * 2;
  fit = fitGrid(state.width, state.height, roomWidth, roomHeight);
  const ratio = window.devicePixelRatio || 1;
  canvas.style.width = `${fit.pixelWidth}px`;
  canvas.style.height = `${fit.pixelHeight}px`;
  canvas.width = Math.round(fit.pixelWidth * ratio);
  canvas.height = Math.round(fit.pixelHeight * ratio);
  drawGrid(context, fit, state.cells, colors(), ratio);
}

/** Show the state: the grid, the counters and which buttons work. */
function show(next) {
  state = next;
  draw();
  byId("generation-counter").value = `${state.generation} of ${state.generations}`;
  byId("alive-counter").value = String(state.cells.size);
  stepButton.disabled = stepping || state.generation >= state.generations;
}

/** Return the cell under a pointer event, or null when it is outside the grid. */
function cellUnder(event) {
  const box = canvas.getBoundingClientRect();
  return cellAt(fit, event.clientX - box.left, event.clientY - box.top);
}

function startDrag(event) {
  const cell = cellUnder(event);
  if (cell === null || event.button !== 0 || drag !== null) return;
  canvas.setPointerCapture(event.pointerId);
  message.textContent = "";
  const next = toggleCell(state, cell[0], cell[1]);
  drag = { alive: next.cells.has(cellKey(cell[0], cell[1])), last: cell };
  show(next);
}

function continueDrag(event) {
  if (drag === null) return;
  const cell = cellUnder(event);
  const last = drag.last;
  drag.last = cell;
  if (cell === null || (last && cell[0] === last[0] && cell[1] === last[1])) return;
  // Coming back into the grid, the line starts again at the cell the pointer entered.
  const passed = last === null ? [cell] : cellsOnLine(last, cell).slice(1);
  show(paintCells(state, passed, drag.alive));
}

function endDrag() {
  drag = null;
}

/** Ask the server for the next generation; drop the answer if the cells changed. */
async function step() {
  const sent = state;
  stepping = true;
  message.textContent = "";
  show(state);
  try {
    const answer = await fetchNextGeneration(sent.width, sent.height, cellList(sent));
    stepping = false;
    if (state.version === sent.version) {
      show(applyGeneration(state, answer.cells, answer.born_outside));
    } else {
      show(state);
    }
  } catch (error) {
    stepping = false;
    message.textContent = `The next generation could not be computed: ${reason(error)}`;
    show(state);
  }
}

/** Apply a changed width or height, or refuse it with a message and restore it. */
function changeSize(name) {
  const input = sizeInputs[name];
  const { smallest, largest } = limits[name];
  const value = Number(input.value);
  if (value === state[name]) return;
  if (!Number.isInteger(value) || value < smallest || value > largest) {
    const range = `from ${smallest} to ${largest}`;
    message.textContent = `The ${name} must be a whole number ${range}.`;
    input.value = String(state[name]);
    return;
  }
  const size = { width: state.width, height: state.height, [name]: value };
  const { state: next, removed } = resizeGrid(state, size.width, size.height);
  const cells = removed === 1 ? "cell was" : "cells were";
  message.textContent =
    removed === 0 ? "" : `${removed} alive ${cells} outside the new size and removed.`;
  show(next);
}

async function start() {
  try {
    ({ limits } = await fetchSetup());
  } catch (error) {
    message.textContent = `The page could not start: ${reason(error)}`;
    return;
  }
  for (const name of ["width", "height"]) {
    const input = sizeInputs[name];
    input.min = limits[name].smallest;
    input.max = limits[name].largest;
    input.value = limits[name].start;
    input.addEventListener("change", () => changeSize(name));
  }
  show(createState(limits.width.start, limits.height.start, limits.generations.start));
  canvas.addEventListener("pointerdown", startDrag);
  canvas.addEventListener("pointermove", continueDrag);
  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", endDrag);
  stepButton.addEventListener("click", step);
  new ResizeObserver(() => show(state)).observe(sheet);
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () =>
    show(state),
  );
}

start();
