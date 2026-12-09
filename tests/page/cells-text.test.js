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
function fakeCellsText() {
  const elements = {
    box: fakeElement(),
    file: fakeElement(),
    open: fakeElement(),
    apply: fakeElement(),
    saveFile: fakeElement(),
    saveStart: fakeElement(),
    panel: { ...fakeElement(), open: false },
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
      controls.refresh();
    },
    say: (text) => said.push(text),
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

/** Let the controls' awaits run. */
async function settle() {
  for (let i = 0; i < 10; i++) await Promise.resolve();
}

describe("cells text", () => {
  it("Apply to grid replaces the cells with the server's reading of the box", async () => {
    const { elements, page } = fakeCellsText();
    page.shown = toggleCell(page.shown, 1, 1);
    elements.apply.fire("click");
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
    elements.apply.fire("click");
    elements.apply.fire("click");
    const edited = (page.shown = toggleCell(page.shown, 4, 4));
    page.answers[0].resolve({ cells: [[2, 3]] });
    page.answers[1].reject(new Error("refused"));
    await settle();
    expect(page.shown).toBe(edited);
    expect(elements.note.textContent).toBe("");
  });

  it("Apply to grid does nothing while a run is going, and setEnabled holds the buttons", () => {
    const { elements, page, controls } = fakeCellsText();
    page.editing = false;
    elements.apply.fire("click");
    expect(page.answers).toHaveLength(0);
    controls.setEnabled(false);
    expect(elements.apply.disabled && elements.open.disabled).toBe(true);
    expect(elements.saveFile.disabled || elements.saveStart.disabled).toBe(false);
  });

  it("the box shows the grid's cells when the panel opens and after each edit", async () => {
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
    await settle();
    page.editing = false;
    page.show(applyGeneration(page.shown, [[5, 5]], false));
    await settle();
    expect(elements.box.value).toBe("[]");
    page.editing = true;
    page.show(page.shown);
    await settle();
    expect(elements.box.value).toBe("[[5,5]]");
  });

  it("the box ends at the newest cells when the grid changes during a request", async () => {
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
    writes[1]();
    await settle();
    expect(elements.box.value).toBe("[[1,1],[2,2]]");
  });

  it("typed text stays when the grid changes, until the panel is reopened", async () => {
    const { elements, page } = fakeCellsText();
    setOpen(elements, true);
    // Typed while the first request is still out.
    type(elements, "(7, 7)");
    await settle();
    page.show(toggleCell(page.shown, 1, 2));
    await settle();
    expect(elements.box.value).toBe("(7, 7)");
    setOpen(elements, false);
    setOpen(elements, true);
    await settle();
    expect(elements.box.value).toBe("[[1,2]]");
  });

  it("text typed before the browser reports the panel open stays", async () => {
    const { elements } = fakeCellsText();
    elements.panel.open = true;
    type(elements, "(7, 7)");
    elements.panel.fire("toggle");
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

  it("the saves take the grid's cells and the starting cells, not typed text", async () => {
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

  it("a save the server fails says so and saves no file", async () => {
    const { elements, page } = fakeCellsText();
    page.writeCells = async () => Promise.reject(new Error("stopped"));
    elements.saveFile.fire("click");
    await settle();
    expect(elements.note.textContent).toBe("The cells could not be saved: stopped");
    expect(page.downloads).toEqual([]);
  });

  it("a box that could not be filled says so, and closing clears the message", async () => {
    const { elements, page } = fakeCellsText();
    page.writeCells = async () => Promise.reject(new Error("stopped"));
    setOpen(elements, true);
    await settle();
    expect(elements.note.textContent).toBe("The cells could not be shown: stopped");
    setOpen(elements, false);
    expect(elements.note.textContent).toBe("");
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
    elements.apply.fire("click");
    page.editing = false;
    page.answers[0].resolve({ cells: [[2, 3]] });
    await settle();
    expect(page.shown.cells.size).toBe(0);
  });

  it("a file that cannot be read says so and applies nothing", async () => {
    const { elements, page } = fakeCellsText();
    elements.file.files = [{ text: async () => Promise.reject(new Error("gone")) }];
    elements.file.fire("change");
    await settle();
    expect(elements.note.textContent).toBe("The file could not be read: gone");
    expect(page.answers).toHaveLength(0);
  });

  it("a change to N made while an Apply is pending stays", async () => {
    const { elements, page } = fakeCellsText();
    elements.apply.fire("click");
    page.shown = setGenerations(page.shown, 40);
    page.answers[0].resolve({ cells: [[2, 3]] });
    await settle();
    expect(cellList(page.shown)).toEqual([[2, 3]]);
    expect(page.shown.generations).toBe(40);
  });

  it("an earlier Apply's answer does not win over a later one", async () => {
    const { elements, page } = fakeCellsText();
    elements.apply.fire("click");
    elements.apply.fire("click");
    page.answers[0].resolve({ cells: [[2, 3]] });
    await settle();
    page.answers[1].resolve({ cells: [[7, 7]] });
    await settle();
    expect(cellList(page.shown)).toEqual([[7, 7]]);
  });
});
