// Tests of the page's state: edits, generations, reset and resize (rule 10).
import { describe, expect, it } from "vitest";
import {
  applyGeneration,
  cellList,
  clearCells,
  createState,
  paintCell,
  paintCells,
  placePattern,
  replaceCells,
  resetToStart,
  resizeGrid,
  toggleCell,
} from "../../src/conway/web/page/grid-state.js";

const blinker = [
  [4, 5],
  [5, 5],
  [6, 5],
];

/** Return a state at generation 2 with the given starting cells. */
function twoGenerationsOn(cells) {
  let state = replaceCells(createState(10, 10, 100), cells);
  state = applyGeneration(state, [[0, 0]], false);
  return applyGeneration(state, [[1, 1]], false);
}

describe("grid state", () => {
  it("switching a cell twice restores the cells", () => {
    const start = replaceCells(createState(10, 10, 100), blinker);
    const twice = toggleCell(toggleCell(start, 5, 5), 5, 5);
    expect(cellList(twice)).toEqual(cellList(start));
    expect(cellList(toggleCell(start, 5, 5))).toEqual([
      [4, 5],
      [6, 5],
    ]);
  });

  it("after any edit the generation is 0 and the start equals the cells shown", () => {
    const edits = [
      (s) => toggleCell(s, 3, 3),
      (s) => paintCell(s, 3, 3, true),
      (s) => paintCell(s, 1, 1, false),
      (s) =>
        paintCells(
          s,
          [
            [7, 7],
            [8, 8],
          ],
          true,
        ),
      (s) => clearCells(s),
      (s) => replaceCells(s, [[2, 2]]),
      (s) => resizeGrid(s, 20, 30).state,
    ];
    for (const edit of edits) {
      const state = edit(twoGenerationsOn(blinker));
      expect(state.generation).toBe(0);
      expect([...state.start].sort()).toEqual([...state.cells].sort());
    }
  });

  it("reset restores the starting cells at generation 0", () => {
    const state = resetToStart(twoGenerationsOn(blinker));
    expect(state.generation).toBe(0);
    expect(cellList(state)).toEqual(blinker);
  });

  it("a dropped birth stays reported until a reset or an edit", () => {
    let state = replaceCells(createState(10, 10, 100), blinker);
    expect(state.bornOutside).toBe(false);
    state = applyGeneration(state, blinker, true);
    state = applyGeneration(state, blinker, false);
    expect(state.bornOutside).toBe(true);
    expect(resetToStart(state).bornOutside).toBe(false);
    expect(toggleCell(state, 1, 1).bornOutside).toBe(false);
  });

  it("clear leaves no cells", () => {
    expect(cellList(clearCells(twoGenerationsOn(blinker)))).toEqual([]);
  });

  it("a generation replaces the cells and counts up without changing the start", () => {
    const state = twoGenerationsOn(blinker);
    expect(state.generation).toBe(2);
    expect(cellList(state)).toEqual([[1, 1]]);
    expect(state.start.size).toBe(3);
  });

  it("each change to the cells gets a new version", () => {
    const first = createState(10, 10, 100);
    const edited = toggleCell(first, 1, 1);
    const stepped = applyGeneration(edited, [], false);
    const versions = new Set([first.version, edited.version, stepped.version]);
    expect(versions.size).toBe(3);
  });

  it("painting a cell that already has the state keeps the same state", () => {
    const state = replaceCells(createState(10, 10, 100), blinker);
    expect(paintCell(state, 4, 5, true)).toBe(state);
  });

  it("painting several cells sets each and keeps the state when none changes", () => {
    const state = replaceCells(createState(10, 10, 100), blinker);
    const painted = paintCells(
      state,
      [
        [4, 5],
        [1, 1],
        [2, 1],
      ],
      true,
    );
    expect(cellList(painted)).toEqual([[1, 1], [2, 1], ...blinker]);
    expect(
      cellList(
        paintCells(
          painted,
          [
            [1, 1],
            [5, 5],
          ],
          false,
        ),
      ),
    ).toEqual([
      [2, 1],
      [4, 5],
      [6, 5],
    ]);
    expect(
      paintCells(
        state,
        [
          [4, 5],
          [6, 5],
        ],
        true,
      ),
    ).toBe(state);
  });

  it("making the grid smaller removes the cells outside and says how many", () => {
    const state = replaceCells(createState(20, 20, 100), [
      [1, 1],
      [15, 1],
      [1, 12],
      [14, 11],
    ]);
    const { state: smaller, removed } = resizeGrid(state, 15, 12);
    expect(removed).toBe(2);
    expect([smaller.width, smaller.height]).toEqual([15, 12]);
    expect(cellList(smaller)).toEqual([
      [1, 1],
      [14, 11],
    ]);
  });

  it("the cell list is sorted by x and then by y", () => {
    const state = replaceCells(createState(10, 10, 100), [
      [3, 1],
      [1, 5],
      [1, 2],
    ]);
    expect(cellList(state)).toEqual([
      [1, 2],
      [1, 5],
      [3, 1],
    ]);
  });

  it("a pattern that fits adds all its cells at the cell given and removes none", () => {
    const glider = [
      [0, 1],
      [1, 2],
      [2, 0],
      [2, 1],
      [2, 2],
    ];
    const before = replaceCells(createState(10, 10, 5), [[0, 0]]);
    const placed = placePattern(before, glider, [7, 7]);
    expect(cellList(placed)).toEqual([
      [0, 0],
      [7, 8],
      [8, 9],
      [9, 7],
      [9, 8],
      [9, 9],
    ]);
    expect(placed.start).toBe(placed.cells);
    expect(placed.generation).toBe(0);
  });

  it("a pattern with any cell outside the grid places none (rule 12)", () => {
    const before = replaceCells(createState(10, 10, 5), [[0, 0]]);
    const blinkerPattern = [
      [0, 0],
      [1, 0],
      [2, 0],
    ];
    expect(placePattern(before, blinkerPattern, [8, 0])).toBeNull();
    expect(placePattern(before, blinkerPattern, [7, 9])).not.toBeNull();
    expect(placePattern(before, blinkerPattern, [0, 10])).toBeNull();
  });

  it("a pattern placed over cells already alive is still an edit", () => {
    let state = replaceCells(createState(10, 10, 5), [[2, 2]]);
    state = applyGeneration(state, [[2, 2]], false);
    const placed = placePattern(state, [[0, 0]], [2, 2]);
    expect(placed.generation).toBe(0);
    expect(placed.start).toBe(placed.cells);
    expect(cellList(placed)).toEqual([[2, 2]]);
  });
});
