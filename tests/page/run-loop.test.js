// Tests of Go and Pause with a fake server and a fake clock (rule 11).
import { describe, expect, it } from "vitest";
import { createRunLoop } from "../../src/conway/web/page/run-loop.js";
import {
  applyGeneration,
  cellList,
  createState,
  replaceCells,
  setGenerations,
  toggleCell,
} from "../../src/conway/web/page/grid-state.js";

/**
 * Return a page for the loop: its state starts at generation `from` of `generations`,
 * its server answers only when the test says, and its clock moves only when told.
 */
function fakePage(from, generations, serverMs = 0) {
  let state = replaceCells(createState(20, 20, generations), [[1, 1]]);
  for (let g = 0; g < from; g++) state = applyGeneration(state, [[1, 1]], false);
  // Arrays made outside the object literal hold any value for the type checker.
  const requests = [];
  const sleeps = [];
  const stops = [];
  const page = {
    requests,
    inFlight: 0,
    mostInFlight: 0,
    sleeps,
    stops,
    time: 0,
    speedSetting: 10,
    current: () => state,
    show: (next) => (state = next),
    edit: (change) => (state = change(state)),
    fetchNext: (width, height, cells) => {
      page.inFlight += 1;
      page.mostInFlight = Math.max(page.mostInFlight, page.inFlight);
      return new Promise((resolve, reject) => {
        page.requests.push({
          cells,
          answer: (answer) => {
            page.inFlight -= 1;
            page.time += serverMs;
            resolve(answer);
          },
          fail: (error) => {
            page.inFlight -= 1;
            reject(error);
          },
        });
      });
    },
    speed: () => page.speedSetting,
    now: () => page.time,
    sleep: async (ms) => {
      page.sleeps.push(ms);
      page.time += ms;
    },
    stopped: (error) => page.stops.push(error),
  };
  return page;
}

/** Let the loop's awaits run. */
async function settle() {
  for (let i = 0; i < 10; i++) await Promise.resolve();
}

/** Answer each request the loop sends with the marker cell (2, 2), until it stops. */
async function answerAll(page) {
  for (let i = 0; i < 100 && page.stops.length === 0; i++) {
    await settle();
    const request = page.requests.find((r) => !r.done);
    if (!request) continue;
    request.done = true;
    request.answer({ cells: [[2, 2]], born_outside: false });
  }
  await settle();
}

describe("run loop", () => {
  it("from g below N, Go sends exactly N minus g requests and stops at N", async () => {
    const page = fakePage(3, 10);
    const loop = createRunLoop(page);
    loop.go();
    await answerAll(page);
    expect(page.requests).toHaveLength(7);
    expect(page.current().generation).toBe(10);
    expect(cellList(page.current())).toEqual([[2, 2]]);
    expect(page.stops).toEqual([undefined]);
    expect(loop.isRunning()).toBe(false);
  });

  it("no request is sent before the last one is answered", async () => {
    const page = fakePage(0, 5);
    createRunLoop(page).go();
    await answerAll(page);
    expect(page.requests).toHaveLength(5);
    expect(page.mostInFlight).toBe(1);
  });

  it("at generation N, Go sends nothing", async () => {
    const page = fakePage(4, 4);
    const loop = createRunLoop(page);
    await loop.go();
    expect(page.requests).toHaveLength(0);
    expect(page.stops).toEqual([undefined]);
  });

  it("an answer after Pause changes nothing and no request follows", async () => {
    const page = fakePage(0, 10);
    const loop = createRunLoop(page);
    loop.go();
    await settle();
    const before = page.current();
    loop.pause();
    page.requests[0].answer({ cells: [[2, 2]], born_outside: false });
    await settle();
    expect(page.current()).toBe(before);
    expect(page.requests).toHaveLength(1);
    expect(page.stops).toEqual([undefined]);
  });

  it("an answer after an edit changes nothing and ends the run", async () => {
    const page = fakePage(0, 10);
    const loop = createRunLoop(page);
    loop.go();
    await settle();
    page.edit((state) => toggleCell(state, 5, 5));
    const edited = page.current();
    page.requests[0].answer({ cells: [[2, 2]], born_outside: false });
    await settle();
    expect(page.current()).toBe(edited);
    expect(page.requests).toHaveLength(1);
    expect(loop.isRunning()).toBe(false);
  });

  it("a fast server waits out each generation's share of a second", async () => {
    const page = fakePage(0, 3);
    page.speedSetting = 4;
    createRunLoop(page).go();
    await answerAll(page);
    expect(page.sleeps).toEqual([250, 250]);
  });

  it("the run ends once generation N is shown, with no wait after it", async () => {
    const page = fakePage(0, 1);
    page.speedSetting = 1;
    const loop = createRunLoop(page);
    loop.go();
    await answerAll(page);
    expect(page.sleeps).toEqual([]);
    expect(loop.isRunning()).toBe(false);
  });

  it("N lowered to the generation shown mid-request ends the run", async () => {
    const page = fakePage(2, 10);
    const loop = createRunLoop(page);
    loop.go();
    await settle();
    page.edit((state) => setGenerations(state, 2));
    page.requests[0].answer({ cells: [[2, 2]], born_outside: false });
    await settle();
    expect(page.current().generation).toBe(2);
    expect(page.current().generations).toBe(2);
    expect(page.stops).toEqual([undefined]);
    expect(loop.isRunning()).toBe(false);
  });

  it("N changed while a request is out is kept when the answer is shown", async () => {
    const page = fakePage(0, 10);
    const loop = createRunLoop(page);
    loop.go();
    await settle();
    page.edit((state) => setGenerations(state, 3));
    await answerAll(page);
    expect(page.current().generations).toBe(3);
    expect(page.current().generation).toBe(3);
    expect(page.requests).toHaveLength(3);
  });

  it("a server slower than the speed sets the pace, with no wait added", async () => {
    const page = fakePage(0, 3, 300);
    page.speedSetting = 4;
    createRunLoop(page).go();
    await answerAll(page);
    expect(page.sleeps).toEqual([]);
    expect(page.current().generation).toBe(3);
  });

  it("a failed request stops the run at the generation shown and says why", async () => {
    const page = fakePage(0, 10);
    const loop = createRunLoop(page);
    loop.go();
    await settle();
    page.requests[0].answer({ cells: [[2, 2]], born_outside: false });
    await settle();
    page.requests[1].fail(new Error("The server stopped."));
    await settle();
    expect(page.current().generation).toBe(1);
    expect(page.stops.map((error) => error?.message)).toEqual(["The server stopped."]);
    expect(loop.isRunning()).toBe(false);
  });

  it("Go after Pause waits for the paused run's request to be answered", async () => {
    const page = fakePage(0, 3);
    const loop = createRunLoop(page);
    loop.go();
    await settle();
    loop.pause();
    await loop.go();
    expect(page.requests).toHaveLength(1);
    expect(loop.isWaiting()).toBe(true);
    page.requests[0].answer({ cells: [[2, 2]], born_outside: false });
    await settle();
    expect(loop.isWaiting()).toBe(false);
    expect(page.current().generation).toBe(0);
  });

  it("a failure for cells edited since the request is not reported", async () => {
    const page = fakePage(0, 10);
    const loop = createRunLoop(page);
    loop.go();
    await settle();
    page.edit((state) => toggleCell(state, 5, 5));
    page.requests[0].fail(new Error("The server stopped."));
    await settle();
    expect(page.stops).toEqual([undefined]);
    expect(loop.isRunning()).toBe(false);
  });

  it("the run ends at the generation where no cell is left alive", async () => {
    const page = fakePage(0, 10);
    const loop = createRunLoop(page);
    loop.go();
    await settle();
    page.requests[0].answer({ cells: [[2, 2]], born_outside: false });
    await settle();
    page.requests[1].answer({ cells: [], born_outside: false });
    await settle();
    expect(page.requests).toHaveLength(2);
    expect(page.current().generation).toBe(2);
    expect(page.sleeps).toHaveLength(1);
    expect(page.stops).toEqual([undefined]);
    expect(loop.isRunning()).toBe(false);
  });

  it("Go on a grid with no alive cells sends nothing", async () => {
    const page = fakePage(0, 10);
    page.edit((state) => toggleCell(state, 1, 1));
    const loop = createRunLoop(page);
    await loop.go();
    expect(page.requests).toHaveLength(0);
    expect(page.stops).toEqual([undefined]);
  });

  it("Go while running starts no second run", async () => {
    const page = fakePage(0, 2);
    const loop = createRunLoop(page);
    loop.go();
    loop.go();
    await answerAll(page);
    expect(page.requests).toHaveLength(2);
    expect(page.mostInFlight).toBe(1);
  });
});
