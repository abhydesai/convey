// Go, Pause and speed: running from the generation shown to generation N, one request
// to the server per generation, with one request out at most.
//
// The loop is given what it touches, so a test can give it a fake server and a fake
// clock: `current()` returns the state shown, `show(state)` shows a new one,
// `fetchNext(width, height, cells)` asks for the next generation, `speed()` returns the
// generations per second, `now()` the time in milliseconds, `sleep(ms)` waits, and
// `stopped(error)` is told when a run ends, with the error that ended it, if any.
import { applyGeneration, cellList } from "./grid-state.js";

// Create the run loop with the functions above.
export function createRunLoop(page) {
  let running = false;
  // Each run gets a number; an answer for an earlier run, after Pause, is dropped.
  let run = 0;

  /** End the run, if it is still the one numbered `id`, and say why. */
  function finish(id, error) {
    if (id !== run || !running) return;
    running = false;
    page.stopped(error);
  }

  /** Run from the generation shown until generation N, a pause or a failure. */
  async function go() {
    if (running) return;
    running = true;
    run += 1;
    const id = run;
    try {
      while (id === run) {
        const sent = page.current();
        if (sent.generation >= sent.generations) break;
        const started = page.now();
        const answer = await page.fetchNext(sent.width, sent.height, cellList(sent));
        // After a pause, or an edit that changed the cells, the answer changes nothing;
        // an edit also ends the run.
        if (id !== run) return;
        if (page.current().version !== sent.version) break;
        page.show(applyGeneration(sent, answer.cells, answer.born_outside));
        // A server slower than the speed sets the pace; then no wait is added.
        const wait = 1000 / page.speed() - (page.now() - started);
        if (wait > 0) await page.sleep(wait);
      }
      finish(id);
    } catch (error) {
      finish(id, error);
    }
  }

  // Stop the run at the generation shown; an answer still to come is dropped.
  function pause() {
    if (!running) return;
    running = false;
    run += 1;
    page.stopped();
  }

  return { go, pause, isRunning: () => running };
}
