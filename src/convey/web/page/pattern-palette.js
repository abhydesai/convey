// The palette of patterns in the rail beside the grid, and placing one: by dragging it
// onto the grid with the browser's own drag and drop, or by picking it and then
// clicking a cell.
// While a pattern is dragged or picked, its outline follows the pointer on the grid.
// Its Vitest tests use fake elements; Playwright drags in a real browser.
//
// The palette is given what it touches: `cellUnder(event)` returns the cell under a
// pointer or drag event, or null outside the grid; `outline(pattern, cell)` shows the
// outline of a pattern placed at the cell, or none when either is null;
// `place(pattern, cell)` places it and returns whether it fitted; and `editable()` says
// whether edits are allowed now.

const SVG = "http://www.w3.org/2000/svg";

/** Return a small picture of the pattern's cells, filled with the text's colour. */
function preview(cells) {
  const width = Math.max(...cells.map(([x]) => x)) + 1;
  const height = Math.max(...cells.map(([, y]) => y)) + 1;
  const picture = document.createElementNS(SVG, "svg");
  picture.setAttribute("viewBox", `-0.5 -0.5 ${width + 1} ${height + 1}`);
  picture.setAttribute("preserveAspectRatio", "xMinYMid meet");
  picture.setAttribute("aria-hidden", "true");
  for (const [x, y] of cells) {
    const square = document.createElementNS(SVG, "rect");
    square.setAttribute("x", String(x + 0.1));
    square.setAttribute("y", String(y + 0.1));
    square.setAttribute("width", "0.8");
    square.setAttribute("height", "0.8");
    picture.append(square);
  }
  return picture;
}

/** Return the note on what a pattern does, which describes its button. It sits beside
 * the button, not in it, so the button's name stays the pattern's name alone. */
function patternNote(pattern, button) {
  const note = document.createElement("span");
  note.className = "note";
  note.id = `note-${pattern.name.toLowerCase().replaceAll(" ", "-")}`;
  note.textContent = pattern.note ?? "";
  button.setAttribute("aria-describedby", note.id);
  return note;
}

/** Return the palette's button for a pattern. */
function patternButton(pattern) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "pattern";
  button.draggable = true;
  button.setAttribute("aria-pressed", "false");
  const name = document.createElement("span");
  name.textContent = pattern.name;
  button.append(preview(pattern.cells), name);
  return button;
}

// Fill the list with the patterns, each {name, note, cells}, and connect them to the
// grid's canvas. Return the palette's controls for the page.
export function createPalette(list, patterns, grid, page) {
  // The pattern picked and waiting for a click on the grid, and the one being dragged.
  let picked = null;
  let dragged = null;
  const buttons = patterns.map(patternButton);

  /** Pick a pattern, or none for null; picking the one picked again unpicks it. */
  function pick(pattern) {
    picked = pattern;
    buttons.forEach((button, i) =>
      button.setAttribute("aria-pressed", String(patterns[i] === pattern)),
    );
    grid.classList.toggle("placing", pattern !== null);
    page.outline(null, null);
  }

  patterns.forEach((pattern, i) => {
    const button = buttons[i];
    button.addEventListener("click", () => pick(picked === pattern ? null : pattern));
    button.addEventListener("dragstart", (event) => {
      if (!page.editable()) return event.preventDefault();
      if (picked !== null) pick(null);
      dragged = pattern;
      // A type of its own, so a drop on a text box does not type the name into it.
      event.dataTransfer.setData("application/x-convey-pattern", pattern.name);
      event.dataTransfer.effectAllowed = "copy";
    });
    button.addEventListener("dragend", () => {
      dragged = null;
      page.outline(null, null);
    });
    const item = document.createElement("li");
    item.append(button, patternNote(pattern, button));
    list.append(item);
  });

  grid.addEventListener("dragover", (event) => {
    if (dragged === null || !page.editable()) return;
    // Letting the event through refuses the drop; stopping it allows it.
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    page.outline(dragged, page.cellUnder(event));
  });
  grid.addEventListener("dragleave", () => page.outline(null, null));
  grid.addEventListener("drop", (event) => {
    if (dragged === null) return;
    event.preventDefault();
    const [pattern, cell] = [dragged, page.cellUnder(event)];
    dragged = null;
    page.outline(null, null);
    if (cell !== null && page.editable()) page.place(pattern, cell);
  });
  grid.addEventListener("pointermove", (event) => {
    if (picked !== null) page.outline(picked, page.cellUnder(event));
  });
  grid.addEventListener("pointerleave", () => page.outline(null, null));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && picked !== null) pick(null);
  });

  return {
    /** Place the picked pattern at the cell; return whether a pattern was picked. A
     * pattern that fits is unpicked; one that does not stays picked for another try. */
    placePicked(cell) {
      if (picked === null) return false;
      if (page.place(picked, cell)) pick(null);
      return true;
    },
    /** Allow the palette to be used, or not, as while a run is going. */
    setEnabled(enabled) {
      for (const button of buttons) button.disabled = !enabled;
      if (!enabled && picked !== null) pick(null);
    },
  };
}
