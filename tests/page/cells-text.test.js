// Tests of the cells text controls with fake elements and a fake server: the box
// following the grid, Apply to grid, Open file, the two saves, and answers dropped after
// an edit.
import { describe, expect, it } from "vitest";
import { createCellsText } from "../../src/conway/web/page/cells-text.js";
import {
  applyGeneration,
  cellList,
  createState,
  setGenerations,
  toggleCell,
} from "../../src/conway/web/page/grid-state.js";

/** Return a fake element that records its listeners and can fire them. */
function fakeElement() {
  const listeners = {};
  return {
    value: "",
    disabled: false,
    files: /** @type {any} */ (null),
    click: () => {},
    addEventListener: (type, listener) => (listeners[type] = listener),
    fire: (type) => listeners[type](),
  };
}

/** Return the controls with fake elements, a page and a server that answers when told. */
function fakeCellsText({ open = false, text = "" } = {}) {
  const elements = {
    box: { ...fakeElement(), value: text },
    file: fakeElement(),
    open: fakeElement(),
    apply: fakeElement(),
    saveFile: fakeElement(),
    saveStart: fakeElement(),
    panel: { ...fakeElement(), open },
    note: { textContent: "" },
  };
  // Arrays made outside the object literal hold any value for the type checker.
  const said = [];
  const answers = [];
  const downloads = [];
  const page = {
    said,
    answers,
    downloads,
    shown: createState(10, 10, 5),
    editing: true,
    state: () => page.shown,
    // As main.js does, showing a state tells the controls.
    show: (next) => {
      page.shown = next;
      controls.setEnabled(page.editing);
      controls.refresh();
    },
    // As main.js does, a message under the grid, or none, clears the panel's.
    say: (text) => {
      said.push(text);
      elements.note.textContent = "";
    },
    editable: () => page.editing,
    readCells: () => new Promise((resolve, reject) => answers.push({ resolve, reject })),
    writeCells: async (cells) => ({ text: JSON.stringify(cells) }),
    download: (name, text) => downloads.push([name, text]),
  };
  const controls = createCellsText(elements, page);
  return { elements, page, controls };
}

/** Open or close the panel, as a click on its summary does. */
function setOpen(elements, open) {
  elements.panel.open = open;
  elements.panel.fire("toggle");
}

/** Put text in the box as typing does. */
function type(elements, text) {
  elements.box.value = text;
  elements.box.fire("input");
}

/** Type text and press Apply to grid; the fake server's answer does not depend on it. */
function applyTyped(elements) {
  type(elements, "(2, 3)");
  elements.apply.fire("click");
}

/** Choose a file whose read ends when told; return the functions that end it. */
function chooseSlowFile(elements) {
  const reads = [];
  const text = () => new Promise((resolve, reject) => reads.push({ resolve, reject }));
  elements.file.files = [{ text }];
  elements.file.fire("change");
  return reads[0];
}

/** Let the controls' awaits run. */
async function settle() {
  for (let i = 0; i < 10; i++) await Promise.resolve();
}

describe("cells text", () => {
  it("Apply to grid replaces the cells with the server's reading", async () => {
    const { elements, page } = fakeCellsText();
    page.shown = toggleCell(page.shown, 1, 1);
    applyTyped(elements);
    page.answers[0].resolve({ cells: [[2, 3]] });
    await settle();
    expect(cellList(page.shown)).toEqual([[2, 3]]);
    expect(page.shown.start).toBe(page.shown.cells);
  });

  it("a refused text says why, stays in the box and changes no cells", async () => {
    const { elements, page } = fakeCellsText();
    setOpen(elements, true);
    await settle();
    type(elements, "(1, 2)\nx");
    elements.apply.fire("click");
    page.answers[0].reject(new Error("line 2: not a cell in the (x, y) form: x"));
    await settle();
    expect(elements.note.textContent).toBe(
      "Nothing was applied: line 2: not a cell in the (x, y) form: x",
    );
    // The message is in the panel, and the one under the grid is cleared.
    expect(page.said.at(-1)).toBe("");
    expect(page.shown.cells.size).toBe(0);
    page.show(toggleCell(page.shown, 4, 4));
    await settle();
    expect(elements.box.value).toBe("(1, 2)\nx");
  });

  it("an answer or refusal for cells edited meanwhile changes nothing", async () => {
    const { elements, page } = fakeCellsText();
    applyTyped(elements);
    applyTyped(elements);
    const edited = (page.shown = toggleCell(page.shown, 4, 4));
    page.answers[0].resolve({ cells: [[2, 3]] });
    page.answers[1].reject(new Error("refused"));
    await settle();
    expect(page.shown).toBe(edited);
    expect(elements.note.textContent).toBe("");
  });

  it("Apply to grid does nothing during a run, and setEnabled holds the buttons", () => {
    const { elements, page, controls } = fakeCellsText();
    page.editing = false;
    applyTyped(elements);
    expect(page.answers).toHaveLength(0);
    controls.setEnabled(false);
    expect(elements.apply.disabled && elements.open.disabled).toBe(true);
    expect(elements.saveFile.disabled || elements.saveStart.disabled).toBe(false);
  });

  it("the box shows the grid's cells on opening and after each edit", async () => {
    const { elements, page } = fakeCellsText();
    page.show(toggleCell(page.shown, 1, 2));
    await settle();
    expect(elements.box.value).toBe("");
    setOpen(elements, true);
    await settle();
    expect(elements.box.value).toBe("[[1,2]]");
    page.show(toggleCell(page.shown, 3, 4));
    await settle();
    expect(elements.box.value).toBe("[[1,2],[3,4]]");
  });

  it("the box waits for a run to pause or end before it shows the cells", async () => {
    const { elements, page } = fakeCellsText();
    setOpen(elements, true);
    // The run starts while the first request is still out.
    page.editing = false;
    page.show(applyGeneration(page.shown, [[5, 5]], false));
    await settle();
    expect(elements.box.value).toBe("[]");
    page.editing = true;
    page.show(page.shown);
    await settle();
    expect(elements.box.value).toBe("[[5,5]]");
  });

  it("the box ends at the newest cells after edits during a request", async () => {
    const { elements, page } = fakeCellsText();
    const writes = [];
    page.writeCells = (cells) =>
      new Promise((resolve) =>
        writes.push(() => resolve({ text: JSON.stringify(cells) })),
      );
    setOpen(elements, true);
    page.show(toggleCell(page.shown, 1, 1));
    page.show(toggleCell(page.shown, 2, 2));
    // One request is out at a time, and the next one asks for the newest cells.
    expect(writes).toHaveLength(1);
    writes[0]();
    await settle();
    expect(writes).toHaveLength(2);
    expect(elements.box.value).toBe("");
    writes[1]();
    await settle();
    expect(elements.box.value).toBe("[[1,1],[2,2]]");
  });

  it("typed text stays when the grid changes", async () => {
    const { elements, page } = fakeCellsText();
    setOpen(elements, true);
    // Typed while the first request is still out.
    type(elements, "(7, 7)");
    await settle();
    page.show(toggleCell(page.shown, 1, 2));
    await settle();
    expect(elements.box.value).toBe("(7, 7)");
  });

  it("text typed before the browser reports the panel open stays", async () => {
    const { elements } = fakeCellsText();
    elements.panel.open = true;
    type(elements, "(7, 7)");
    elements.panel.fire("toggle");
    await settle();
    expect(elements.box.value).toBe("(7, 7)");
  });

  it("text typed before the page has started stays", async () => {
    const { elements, controls } = fakeCellsText({ open: true, text: "(7, 7)" });
    controls.refresh();
    await settle();
    expect(elements.box.value).toBe("(7, 7)");
  });

  it("once typed text is applied, the box follows the grid again", async () => {
    const { elements, page } = fakeCellsText();
    setOpen(elements, true);
    await settle();
    type(elements, "(2, 3)");
    elements.apply.fire("click");
    page.answers[0].resolve({ cells: [[2, 3]] });
    await settle();
    expect(elements.box.value).toBe("[[2,3]]");
  });

  it("text typed while an Apply is pending stays in the box", async () => {
    const { elements, page } = fakeCellsText();
    setOpen(elements, true);
    await settle();
    type(elements, "(2, 3)");
    elements.apply.fire("click");
    type(elements, "(2, 3)\n(4, 5)");
    page.answers[0].resolve({ cells: [[2, 3]] });
    await settle();
    expect(cellList(page.shown)).toEqual([[2, 3]]);
    expect(elements.box.value).toBe("(2, 3)\n(4, 5)");
  });

  it("the saves take the grid's and the starting cells, not typed text", async () => {
    const { elements, page } = fakeCellsText();
    page.shown = toggleCell(page.shown, 1, 2);
    page.shown = applyGeneration(page.shown, [[5, 5]], false);
    type(elements, "(7, 7)");
    elements.saveFile.fire("click");
    await settle();
    elements.saveStart.fire("click");
    await settle();
    expect(page.downloads).toEqual([
      ["cells.txt", "[[5,5]]"],
      ["cells-start.txt", "[[1,2]]"],
    ]);
  });

  it("Apply to grid does not undo an edit the box does not show yet", async () => {
    const { elements, page } = fakeCellsText();
    setOpen(elements, true);
    await settle();
    page.show(toggleCell(page.shown, 1, 2));
    elements.apply.fire("click");
    expect(page.answers).toHaveLength(0);
    await settle();
    elements.apply.fire("click");
    expect(page.answers).toHaveLength(1);
  });

  it("a refusal after the panel has closed is shown under the grid", async () => {
    const { elements, page } = fakeCellsText();
    setOpen(elements, true);
    applyTyped(elements);
    setOpen(elements, false);
    page.answers[0].reject(new Error("refused"));
    await settle();
    expect(elements.note.textContent).toBe("");
    expect(page.said.at(-1)).toBe("Nothing was applied: refused");
  });

  it("a failed save saves no file and leaves the message under the grid", async () => {
    const { elements, page } = fakeCellsText();
    setOpen(elements, true);
    await settle();
    page.writeCells = async () => Promise.reject(new Error("stopped"));
    elements.saveFile.fire("click");
    page.say("The run stopped.");
    await settle();
    expect(page.downloads).toEqual([]);
    expect(page.said.at(-1)).toBe("The run stopped.");
    expect(elements.note.textContent).toBe("The cells could not be saved: stopped");
  });

  it("a fill that works clears the message of one that failed", async () => {
    const { elements, page } = fakeCellsText();
    const writeCells = page.writeCells;
    page.writeCells = async () => Promise.reject(new Error("stopped"));
    setOpen(elements, true);
    await settle();
    expect(elements.note.textContent).toBe("The cells could not be shown: stopped");
    // The box does not show the grid's cells, so it is not applied.
    elements.apply.fire("click");
    expect(page.answers).toHaveLength(0);
    page.writeCells = writeCells;
    page.show(toggleCell(page.shown, 1, 2));
    await settle();
    expect(elements.box.value).toBe("[[1,2]]");
    expect(elements.note.textContent).toBe("");
  });

  it("reopening the panel drops typed text when the grid has not changed", async () => {
    const { elements } = fakeCellsText();
    setOpen(elements, true);
    await settle();
    type(elements, "(7, 7)");
    setOpen(elements, false);
    setOpen(elements, true);
    await settle();
    expect(elements.box.value).toBe("[]");
  });

  it("a refused file's text stays in the box when the grid changes", async () => {
    const { elements, page } = fakeCellsText();
    setOpen(elements, true);
    await settle();
    elements.file.files = [{ text: async () => "(50, 6)\n" }];
    elements.file.fire("change");
    await settle();
    page.answers[0].reject(new Error("outside the grid"));
    await settle();
    page.show(toggleCell(page.shown, 1, 2));
    await settle();
    expect(elements.box.value).toBe("(50, 6)\n");
  });

  it("Open file reads the chosen file into the box and applies it", async () => {
    const { elements, page } = fakeCellsText();
    elements.file.fire("change");
    expect(page.answers).toHaveLength(0);
    elements.file.files = [{ text: async () => "(5, 6)\n" }];
    elements.file.fire("change");
    await settle();
    expect(elements.box.value).toBe("(5, 6)\n");
    expect(page.answers).toHaveLength(1);
  });

  it("an Apply answer that arrives once a run has started changes nothing", async () => {
    const { elements, page } = fakeCellsText();
    applyTyped(elements);
    page.editing = false;
    page.answers[0].resolve({ cells: [[2, 3]] });
    await settle();
    expect(page.shown.cells.size).toBe(0);
  });

  it("a file that cannot be read says so and applies nothing", async () => {
    const { elements, page } = fakeCellsText();
    setOpen(elements, true);
    await settle();
    elements.file.files = [{ text: async () => Promise.reject(new Error("gone")) }];
    elements.file.fire("change");
    await settle();
    expect(elements.note.textContent).toBe("The file could not be read: gone");
    expect(page.answers).toHaveLength(0);
  });

  it("a change to N made while an Apply is pending stays", async () => {
    const { elements, page } = fakeCellsText();
    applyTyped(elements);
    page.shown = setGenerations(page.shown, 40);
    page.answers[0].resolve({ cells: [[2, 3]] });
    await settle();
    expect(cellList(page.shown)).toEqual([[2, 3]]);
    expect(page.shown.generations).toBe(40);
  });

  it("an earlier Apply's answer does not win over a later one", async () => {
    const { elements, page } = fakeCellsText();
    applyTyped(elements);
    applyTyped(elements);
    page.answers[0].resolve({ cells: [[2, 3]] });
    await settle();
    page.answers[1].resolve({ cells: [[7, 7]] });
    await settle();
    expect(cellList(page.shown)).toEqual([[7, 7]]);
  });

  it("a file read that ends after a later file's is dropped", async () => {
    const { elements, page } = fakeCellsText();
    const first = chooseSlowFile(elements);
    const second = chooseSlowFile(elements);
    second.resolve("(2, 2)");
    await settle();
    first.resolve("(1, 1)");
    await settle();
    expect(elements.box.value).toBe("(2, 2)");
    expect(page.answers).toHaveLength(1);
  });

  it("a file read that ends after the user has typed is dropped", async () => {
    const { elements, page } = fakeCellsText();
    const read = chooseSlowFile(elements);
    type(elements, "(7, 7)");
    read.resolve("(1, 1)");
    await settle();
    expect(elements.box.value).toBe("(7, 7)");
    expect(page.answers).toHaveLength(0);
  });

  it("a file read that ends after an Apply is dropped", async () => {
    const { elements, page } = fakeCellsText();
    setOpen(elements, true);
    await settle();
    const read = chooseSlowFile(elements);
    elements.apply.fire("click");
    read.resolve("(1, 1)");
    await settle();
    expect(elements.box.value).toBe("[]");
    expect(page.answers).toHaveLength(1);
  });

  it("a dropped file read that fails shows no message", async () => {
    const { elements } = fakeCellsText();
    setOpen(elements, true);
    const read = chooseSlowFile(elements);
    type(elements, "(7, 7)");
    read.reject(new Error("gone"));
    await settle();
    expect(elements.note.textContent).toBe("");
  });

  it("Apply to grid is disabled until the box shows the grid's cells", async () => {
    const { elements, page } = fakeCellsText();
    page.show(page.shown);
    setOpen(elements, true);
    expect(elements.apply.disabled).toBe(true);
    await settle();
    expect(elements.apply.disabled).toBe(false);
    page.show(toggleCell(page.shown, 1, 2));
    expect(elements.apply.disabled).toBe(true);
    await settle();
    expect(elements.apply.disabled).toBe(false);
  });

  it("after a failed fill Apply to grid is disabled until the user types", async () => {
    const { elements, page } = fakeCellsText();
    page.writeCells = async () => Promise.reject(new Error("stopped"));
    page.show(page.shown);
    setOpen(elements, true);
    await settle();
    expect(elements.apply.disabled).toBe(true);
    type(elements, "(7, 7)");
    expect(elements.apply.disabled).toBe(false);
  });

  it("typing during a run leaves Apply to grid disabled until the run ends", () => {
    const { elements, page } = fakeCellsText();
    page.editing = false;
    page.show(page.shown);
    type(elements, "(7, 7)");
    expect(elements.apply.disabled).toBe(true);
    page.editing = true;
    page.show(page.shown);
    expect(elements.apply.disabled).toBe(false);
  });
});
