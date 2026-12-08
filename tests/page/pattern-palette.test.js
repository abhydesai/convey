// Tests of the palette with fake page elements: picking, dragging and dropping, and the
// palette held while a run is going (the placing itself is tested in grid-state's tests).
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPalette } from "../../src/convey/web/page/pattern-palette.js";

/** Return a fake element that records its attributes, children and listeners. */
function fakeElement() {
  const listeners = {};
  const attributes = {};
  const children = [];
  const names = new Set();
  return {
    attributes,
    children,
    names,
    disabled: false,
    setAttribute: (name, value) => (attributes[name] = value),
    append: (...added) => children.push(...added),
    addEventListener: (type, listener) => (listeners[type] ??= []).push(listener),
    classList: { toggle: (name, on) => (on ? names.add(name) : names.delete(name)) },
    /** Send an event to the listeners; return it, to see whether it was prevented. */
    fire(type, fields = {}) {
      const event = {
        prevented: false,
        preventDefault() {
          this.prevented = true;
        },
        dataTransfer: { setData: () => {} },
        ...fields,
      };
      for (const listener of listeners[type] ?? []) listener(event);
      return event;
    },
  };
}

const patterns = [
  {
    name: "Blinker",
    cells: [
      [0, 0],
      [1, 0],
      [2, 0],
    ],
  },
  {
    name: "Glider",
    cells: [
      [0, 1],
      [1, 2],
      [2, 0],
      [2, 1],
      [2, 2],
    ],
  },
];

/** Return the palette with fake elements, and a page that records what it is told. */
function fakePalette({ fits = true } = {}) {
  const list = fakeElement();
  const grid = fakeElement();
  // Arrays made outside the object literal hold any value for the type checker.
  const outlines = [];
  const placed = [];
  const page = {
    outlines,
    placed,
    editing: true,
    cellUnder: (event) => event.cell ?? null,
    outline: (pattern, cell) => outlines.push([pattern?.name ?? null, cell]),
    place: (pattern, cell) => {
      placed.push([pattern.name, cell]);
      return fits;
    },
    editable: () => page.editing,
  };
  const palette = createPalette(list, patterns, grid, page);
  const buttons = list.children.map((item) => item.children[0]);
  return { palette, page, grid, buttons };
}

beforeEach(() => {
  const keys = fakeElement();
  vi.stubGlobal("document", {
    createElement: fakeElement,
    createElementNS: fakeElement,
    addEventListener: keys.addEventListener,
    keys,
  });
});

describe("pattern palette", () => {
  it("lists each pattern as a button with its name and a picture of its cells", () => {
    const { buttons } = fakePalette();
    expect(buttons.map((button) => button.children[1].textContent)).toEqual([
      "Blinker",
      "Glider",
    ]);
    expect(buttons[1].children[0].children).toHaveLength(5);
    expect(buttons.every((b) => b.attributes["aria-pressed"] === "false")).toBe(true);
  });

  it("a picked pattern is placed at the clicked cell, then unpicked", () => {
    const { palette, page, grid, buttons } = fakePalette();
    expect(palette.placePicked([3, 4])).toBe(false);
    buttons[1].fire("click");
    expect(buttons[1].attributes["aria-pressed"]).toBe("true");
    expect(grid.names.has("placing")).toBe(true);
    grid.fire("pointermove", { cell: [3, 4] });
    expect(page.outlines.at(-1)).toEqual(["Glider", [3, 4]]);
    expect(palette.placePicked([3, 4])).toBe(true);
    expect(page.placed).toEqual([["Glider", [3, 4]]]);
    expect(buttons[1].attributes["aria-pressed"]).toBe("false");
    expect(page.outlines.at(-1)).toEqual([null, null]);
  });

  it("a picked pattern that does not fit stays picked; a second click unpicks", () => {
    const { palette, buttons } = fakePalette({ fits: false });
    buttons[0].fire("click");
    expect(palette.placePicked([9, 9])).toBe(true);
    expect(buttons[0].attributes["aria-pressed"]).toBe("true");
    buttons[0].fire("click");
    expect(buttons[0].attributes["aria-pressed"]).toBe("false");
  });

  it("Escape unpicks the picked pattern", () => {
    const { buttons } = fakePalette();
    buttons[0].fire("click");
    // @ts-ignore: the fake document of beforeEach keeps its key listeners.
    document.keys.fire("keydown", { key: "Escape" });
    expect(buttons[0].attributes["aria-pressed"]).toBe("false");
  });

  it("a dragged pattern shows its outline over the grid and is placed on drop", () => {
    const { page, grid, buttons } = fakePalette();
    buttons[1].fire("dragstart");
    const over = grid.fire("dragover", { cell: [5, 6], dataTransfer: {} });
    expect(over.prevented).toBe(true);
    expect(page.outlines.at(-1)).toEqual(["Glider", [5, 6]]);
    grid.fire("drop", { cell: [5, 6] });
    expect(page.placed).toEqual([["Glider", [5, 6]]]);
    expect(page.outlines.at(-1)).toEqual([null, null]);
    grid.fire("drop", { cell: [5, 6] });
    expect(page.placed).toHaveLength(1);
  });

  it("a drop outside the grid, or while a run is going, places nothing", () => {
    const { page, grid, buttons } = fakePalette();
    buttons[0].fire("dragstart");
    grid.fire("drop", {});
    buttons[0].fire("dragstart");
    page.editing = false;
    expect(grid.fire("dragover", { cell: [1, 1] }).prevented).toBe(false);
    grid.fire("drop", { cell: [1, 1] });
    expect(buttons[0].fire("dragstart").prevented).toBe(true);
    expect(page.placed).toEqual([]);
  });

  it("disabling the palette, as while a run is going, unpicks the pattern", () => {
    const { palette, buttons } = fakePalette();
    buttons[0].fire("click");
    palette.setEnabled(false);
    expect(buttons.every((button) => button.disabled)).toBe(true);
    expect(buttons[0].attributes["aria-pressed"]).toBe("false");
    palette.setEnabled(true);
    expect(buttons.every((button) => !button.disabled)).toBe(true);
  });
});
