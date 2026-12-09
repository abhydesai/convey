// Tests of the cells text controls with fake elements and a fake server: Load, Save,
// Open file, and answers dropped after an edit.
import { describe, expect, it } from "vitest";
import { createCellsText } from "../../src/conway/web/page/cells-text.js";
import {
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
    load: fakeElement(),
    save: fakeElement(),
    download: fakeElement(),
    note: { textContent: "" },
  };
  // Arrays made outside the object literal hold any value for the type checker.
  const said = [];
  const answers = [];
  const page = {
    said,
    answers,
    shown: createState(10, 10, 5),
    editing: true,
    state: () => page.shown,
    show: (next) => (page.shown = next),
    say: (text) => said.push(text),
    editable: () => page.editing,
    readCells: () => new Promise((resolve, reject) => answers.push({ resolve, reject })),
    writeCells: async (cells) => ({ text: JSON.stringify(cells) }),
  };
  const controls = createCellsText(elements, page);
  return { elements, page, controls };
}

/** Let the controls' awaits run. */
async function settle() {
  for (let i = 0; i < 10; i++) await Promise.resolve();
}

describe("cells text", () => {
  it("Load replaces the cells with the server's reading of the box", async () => {
    const { elements, page } = fakeCellsText();
    page.shown = toggleCell(page.shown, 1, 1);
    elements.load.fire("click");
    page.answers[0].resolve({ cells: [[2, 3]] });
    await settle();
    expect(cellList(page.shown)).toEqual([[2, 3]]);
    expect(page.shown.start).toBe(page.shown.cells);
  });

  it("a refused text says why and loads nothing", async () => {
    const { elements, page } = fakeCellsText();
    elements.load.fire("click");
    page.answers[0].reject(new Error("line 2: not a cell in the (x, y) form: x"));
    await settle();
    expect(elements.note.textContent).toBe(
      "Nothing was loaded: line 2: not a cell in the (x, y) form: x",
    );
    // The message is in the panel, and the one under the grid is cleared.
    expect(page.said.at(-1)).toBe("");
    expect(page.shown.cells.size).toBe(0);
  });

  it("an answer or refusal for cells edited meanwhile changes nothing", async () => {
    const { elements, page } = fakeCellsText();
    elements.load.fire("click");
    elements.load.fire("click");
    const edited = (page.shown = toggleCell(page.shown, 4, 4));
    page.answers[0].resolve({ cells: [[2, 3]] });
    page.answers[1].reject(new Error("refused"));
    await settle();
    expect(page.shown).toBe(edited);
    expect(elements.note.textContent).toBe("");
  });

  it("Load does nothing while a run is going, and setEnabled holds the buttons", () => {
    const { elements, page, controls } = fakeCellsText();
    page.editing = false;
    elements.load.fire("click");
    expect(page.answers).toHaveLength(0);
    controls.setEnabled(false);
    expect(elements.load.disabled && elements.open.disabled).toBe(true);
    expect(elements.save.disabled).toBe(false);
  });

  it("Save writes the server's text for the cells shown into the box", async () => {
    const { elements, page } = fakeCellsText();
    page.shown = toggleCell(page.shown, 1, 2);
    elements.save.fire("click");
    await settle();
    expect(elements.box.value).toBe("[[1,2]]");
    page.writeCells = async () => Promise.reject(new Error("stopped"));
    elements.save.fire("click");
    await settle();
    expect(elements.note.textContent).toBe("The cells could not be saved: stopped");
  });

  it("Open file reads the chosen file into the box and loads it", async () => {
    const { elements, page } = fakeCellsText();
    elements.file.fire("change");
    expect(page.answers).toHaveLength(0);
    elements.file.files = [{ text: async () => "(5, 6)\n" }];
    elements.file.fire("change");
    await settle();
    expect(elements.box.value).toBe("(5, 6)\n");
    expect(page.answers).toHaveLength(1);
  });

  it("a Load answer that arrives once a run has started changes nothing", async () => {
    const { elements, page } = fakeCellsText();
    elements.load.fire("click");
    page.editing = false;
    page.answers[0].resolve({ cells: [[2, 3]] });
    await settle();
    expect(page.shown.cells.size).toBe(0);
  });

  it("a file that cannot be read says so and loads nothing", async () => {
    const { elements, page } = fakeCellsText();
    elements.file.files = [{ text: async () => Promise.reject(new Error("gone")) }];
    elements.file.fire("change");
    await settle();
    expect(elements.note.textContent).toBe("The file could not be read: gone");
    expect(page.answers).toHaveLength(0);
  });

  it("a change to N made while a Load is pending stays", async () => {
    const { elements, page } = fakeCellsText();
    elements.load.fire("click");
    page.shown = setGenerations(page.shown, 40);
    page.answers[0].resolve({ cells: [[2, 3]] });
    await settle();
    expect(cellList(page.shown)).toEqual([[2, 3]]);
    expect(page.shown.generations).toBe(40);
  });

  it("an earlier Load's answer does not win over a later Load", async () => {
    const { elements, page } = fakeCellsText();
    elements.load.fire("click");
    elements.load.fire("click");
    page.answers[0].resolve({ cells: [[2, 3]] });
    await settle();
    page.answers[1].resolve({ cells: [[7, 7]] });
    await settle();
    expect(cellList(page.shown)).toEqual([[7, 7]]);
  });
});
