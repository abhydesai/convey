// Tests of fitting the grid in the window and finding the cell under a point (rule 13).
import { describe, expect, it } from "vitest";
import {
  cellAt,
  cellsOnLine,
  drawGrid,
  drawOutline,
  fitGrid,
} from "../../src/conway/web/page/grid-canvas.js";

/** Return a small random number generator with a fixed seed, so runs repeat. */
function seededRandom(seed) {
  let value = seed;
  return () => {
    value = (value * 1103515245 + 12345) % 2147483648;
    return value / 2147483648;
  };
}

describe("grid canvas", () => {
  it("the drawn grid lies inside the window wherever one pixel per cell fits", () => {
    const random = seededRandom(3);
    for (let i = 0; i < 500; i++) {
      const width = 10 + Math.floor(random() * 491);
      const height = 10 + Math.floor(random() * 491);
      const roomWidth = width + Math.floor(random() * 2000);
      const roomHeight = height + Math.floor(random() * 2000);
      const fit = fitGrid(width, height, roomWidth, roomHeight);
      expect(fit.cellSize).toBeGreaterThanOrEqual(1);
      expect(fit.pixelWidth).toBeLessThanOrEqual(roomWidth);
      expect(fit.pixelHeight).toBeLessThanOrEqual(roomHeight);
      const larger = fit.cellSize + 1;
      expect(width * larger > roomWidth || height * larger > roomHeight).toBe(true);
    }
  });

  it("a point inside a cell's square maps to that cell", () => {
    const random = seededRandom(5);
    for (let i = 0; i < 500; i++) {
      const width = 10 + Math.floor(random() * 491);
      const height = 10 + Math.floor(random() * 491);
      const fit = fitGrid(width, height, 1200, 900);
      const x = Math.floor(random() * width);
      const y = Math.floor(random() * height);
      const px = x * fit.cellSize + random() * fit.cellSize;
      const py = y * fit.cellSize + random() * fit.cellSize;
      expect(cellAt(fit, px, py)).toEqual([x, y]);
    }
  });

  it("a point outside the drawn grid maps to no cell", () => {
    const fit = fitGrid(10, 10, 100, 100);
    expect(cellAt(fit, -1, 5)).toBeNull();
    expect(cellAt(fit, 5, fit.pixelHeight)).toBeNull();
  });

  it("a drag between two cells passes over every cell on the line", () => {
    expect(cellsOnLine([0, 0], [3, 0])).toEqual([
      [0, 0],
      [1, 0],
      [2, 0],
      [3, 0],
    ]);
    // The line from (0, 0) to (3, 1) crosses (1, 0) and (2, 1) as well as the ends'
    // nearest neighbours, so no crossed cell is skipped.
    expect(cellsOnLine([0, 0], [3, 1])).toEqual([
      [0, 0],
      [1, 0],
      [1, 1],
      [2, 1],
      [3, 1],
    ]);
    expect(cellsOnLine([3, 3], [3, 3])).toEqual([[3, 3]]);
    // A steep line, and a diagonal whose every corner tie crosses the y border first.
    expect(cellsOnLine([0, 0], [1, 3])).toEqual([
      [0, 0],
      [0, 1],
      [0, 2],
      [1, 2],
      [1, 3],
    ]);
    expect(cellsOnLine([0, 0], [2, 2])).toEqual([
      [0, 0],
      [0, 1],
      [1, 1],
      [1, 2],
      [2, 2],
    ]);
  });

  it("each cell of a drag's line shares a side with the one before", () => {
    const random = seededRandom(7);
    for (let i = 0; i < 200; i++) {
      const from = [Math.floor(random() * 40), Math.floor(random() * 40)];
      const to = [Math.floor(random() * 40), Math.floor(random() * 40)];
      const line = cellsOnLine(from, to);
      expect(line[0]).toEqual(from);
      expect(line.at(-1)).toEqual(to);
      const dx = Math.abs(to[0] - from[0]);
      const dy = Math.abs(to[1] - from[1]);
      expect(line).toHaveLength(dx + dy + 1);
      expect(cellsOnLine(to, from)).toEqual([...line].reverse());
      for (let j = 1; j < line.length; j++) {
        const apart =
          Math.abs(line[j][0] - line[j - 1][0]) + Math.abs(line[j][1] - line[j - 1][1]);
        expect(apart).toBe(1);
      }
    }
  });

  it("drawing fills the background and one square per alive cell", () => {
    const calls = [];
    const context = {
      fillStyle: "",
      strokeStyle: "",
      lineWidth: 0,
      setTransform: () => {},
      fillRect: (...args) => calls.push(["fill", ...args]),
      beginPath: () => {},
      moveTo: () => {},
      lineTo: () => {},
      stroke: () => calls.push(["stroke"]),
    };
    const fit = fitGrid(10, 10, 100, 100);
    const colors = { paper: "#fff", line: "#ccc", ink: "#000" };
    drawGrid(context, fit, new Set(["1,2", "3,4"]), colors, 1);
    const fills = calls.filter((call) => call[0] === "fill");
    expect(fills[0]).toEqual(["fill", 0, 0, 100, 100]);
    expect(fills.slice(1)).toEqual([
      ["fill", 10, 20, 10, 10],
      ["fill", 30, 40, 10, 10],
    ]);
    expect(calls.some((call) => call[0] === "stroke")).toBe(true);
  });

  it("an outline is solid where the pattern fits and dashed where it does not", () => {
    const dashes = [];
    const squares = [];
    const context = {
      strokeStyle: "",
      lineWidth: 0,
      setTransform: () => {},
      setLineDash: (dash) => dashes.push(dash),
      strokeRect: (...args) => squares.push([context.strokeStyle, ...args]),
    };
    const fit = fitGrid(10, 10, 100, 100);
    const colors = { fits: "blue", misfits: "red" };
    drawOutline(context, fit, [[1, 2]], true, colors, 1);
    drawOutline(context, fit, [[1, 2]], false, colors, 1);
    expect(squares).toEqual([
      ["blue", 11, 21, 8, 8],
      ["red", 11, 21, 8, 8],
    ]);
    expect(dashes).toEqual([[], [], [3.3333333333333335], []]);
  });

  it("an outline on cells too small for a line inside them fills each cell", () => {
    const fills = [];
    const context = {
      fillStyle: "",
      setTransform: () => {},
      fillRect: (...args) => fills.push([context.fillStyle, ...args]),
    };
    const fit = fitGrid(500, 500, 500, 500);
    const colors = { fits: "blue", misfits: "red" };
    drawOutline(context, fit, [[3, 4]], true, colors, 1);
    drawOutline(context, fit, [[3, 4]], false, colors, 1);
    expect(fills).toEqual([
      ["blue", 3, 4, 1, 1],
      ["red", 3, 4, 1, 1],
    ]);
  });
});
