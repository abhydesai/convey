// Go, Pause and speed: running from the generation shown to generation N, or to the
// generation where no cell is left alive, one request to the server per generation,
// with one request out at most.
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
  // Whether a request is out, perhaps one of a paused run whose answer will be dropped.
  // No new request goes out until it is answered.
  let waiting = false;
  // Each run gets a number; an answer for an earlier run, after Pause, is dropped.
  let run = 0;

  /** End the run, if it is still the one numbered `id`, and say why. */
  function finish(id, error) {
    if (id !== run || !running) return;
    running = false;
    page.stopped(error);
  }

  /** Run from the generation shown until generation N, no cell alive, a pause or a
   * failure. */
  async function go() {
    if (running || waiting) return;
    running = true;
    run += 1;
    const id = run;
    let sent = page.current();
    // A failed request (a refusal, a server that stopped) ends the run; this covers the
    // normal failures, not an adversarial setting.
    try {
      while (id === run) {
        sent = page.current();
        if (sent.generation >= sent.generations) break;
        // With no cell alive, every later generation is empty too, so the run ends.
        if (sent.cells.size === 0) break;
        const started = page.now();
        waiting = true;
        const answer = await page
          .fetchNext(sent.width, sent.height, cellList(sent))
          .finally(() => (waiting = false));
        // After a pause, or an edit that changed the cells, the answer changes nothing;
        // an edit also ends the run.
        if (id !== run) {
          page.show(page.current());
          return;
        }
        const shown = page.current();
        if (shown.version !== sent.version) break;
        // N may have been lowered to the generation shown while the request was out.
        if (shown.generation >= shown.generations) break;
        // The answer goes on the state shown, so a change to N made meanwhile is kept.
        page.show(applyGeneration(shown, answer.cells, answer.born_outside));
        if (page.current().generation >= page.current().generations) break;
        if (page.current().cells.size === 0) break;
        // A server slower than the speed sets the pace; then no wait is added.
        const wait = 1000 / page.speed() - (page.now() - started);
        if (wait > 0) await page.sleep(wait);
      }
      finish(id);
    } catch (error) {
      // A failure for cells edited since the request is not reported, as with Step.
      finish(id, page.current().version === sent.version ? error : undefined);
      if (id !== run) page.show(page.current());
    }
  }

  // Stop the run at the generation shown; an answer still to come is dropped.
  function pause() {
    if (!running) return;
    running = false;
    run += 1;
    page.stopped();
  }

  return { go, pause, isRunning: () => running, isWaiting: () => waiting };
}
