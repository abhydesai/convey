# Web UI

Status: building

## What and why

convey shows a pattern only as text, one generation per run. This work adds a page in
the browser where the starting cells are drawn on a grid and the generations play as an
animation. A second command, `convey-web`, serves the page from the user's machine.

The spec below is merged from four draft specs written from the same requirements.

## Spec

### The command

```
convey-web [--port N]
```

It starts a server on the user's machine, opens the page in the default browser and
prints the page's address. Without `--port` it takes a free port. If the browser cannot
be opened, the printed address still works. Ctrl-C stops it. The existing `convey`
command does not change.

### The grid

The page works on a grid whose width and height are set separately on the page. The
top-left cell is (0, 0); x grows to the right and y grows downward, as in the pictures
`convey --render` prints. Cells outside the grid are always dead: nothing is born
there, and a cell at the edge counts only its neighbours inside the grid.

| Setting | Smallest | Largest | When the page opens |
|---|---|---|---|
| Width, in cells | 10 | 500 | 100 |
| Height, in cells | 10 | 500 | 100 |
| Generations, N | 1 | 10000 | 100 |
| Speed, generations per second | 1 | 60 | 10 |

The page fits the whole grid in the window, at the largest whole number of pixels per
cell that fits. There is no zooming or panning.

### What the page does

- **Size.** Width and height inputs. A value outside the limits is refused with a
  message. Making the grid smaller removes the alive cells outside the new size and
  says how many.
- **Generations and speed.** N and speed inputs. A value outside the limits is refused
  with a message, and so is an N below the generation shown.
- **Drawing.** A click switches a cell between alive and dead. A drag paints every cell
  it passes over with the state the first cell was switched to. "Clear" empties the
  grid.
- **Patterns.** A palette beside the grid lists the patterns in the table below. Dragging
  one onto the grid and dropping it places the pattern with its top-left corner at the
  cell under the pointer. Picking one and then clicking the grid does the same, once;
  Escape or a second click on it unpicks it. In both, an outline of the pattern's cells
  follows the pointer, snapped to the grid. A pattern that would put any cell outside the
  grid is not placed, and its outline shows that it does not fit. Placing adds cells and
  removes none. A placed pattern is ordinary alive cells and cannot be picked up again.
- **Starting cells.** Any edit (a click, a drag, a placed pattern, a load, a resize,
  Clear) makes the cells shown the starting cells at generation 0. Edits are disabled
  while a run is going.
- **Step.** Advances one generation. Disabled at generation N and while a run is going.
- **Go.** Runs from the current generation to generation N at the set speed, then
  stops. While it runs the button reads "Pause" and stops the run at the generation
  shown. If the server is slower than the set speed, the run goes as fast as the
  answers arrive.
- **Reset.** Returns to the starting cells at generation 0.
- **Counters.** The generation as "37 of 100" and the number of alive cells.
- **Cells text.** A text box, "Open file", "Load", "Save" and "Download". "Open file"
  reads the file into the box and loads it. "Load" reads the box's text in the command's
  `(x, y)` form and replaces the grid's cells. A line that is not a cell shows the
  command's own message with its line number, and nothing is loaded. A file with any cell
  outside the grid is not loaded, with a message. "Save" writes the cells shown into the
  box, sorted by x and then y, and "Download" saves the box as `cells.txt`.
- **Edge notice.** From the first generation in which a birth outside the grid was
  left out, the page says that the pattern reached the edge and that the command,
  whose grid is far larger, may give a different result from there on.
- **Errors.** If a request fails, a run stops at the last generation shown and the
  page says so.
- **Look.** Light and dark, following the browser's setting.

| Pattern | Cells, as (x, y) from its top-left corner |
|---|---|
| Block | (0, 0) (1, 0) (0, 1) (1, 1) |
| Blinker | (0, 0) (1, 0) (2, 0) |
| Glider | (0, 1) (1, 2) (2, 0) (2, 1) (2, 2) |
| R-pentomino | (1, 0) (2, 0) (0, 1) (1, 1) (1, 2) |
| Diehard | (6, 0) (0, 1) (1, 1) (1, 2) (5, 2) (6, 2) (7, 2) |
| Gosper glider gun | The 36 cells of the run-length text `24bo$22bobo$12b2o6b2o12b2o$11bo3bo4b2o12b2o$2o8bo5bo3b2o$2o8bo3bob2o4bobo$10bo5bo7bo$11bo3bo$12b2o!`, where `b` is a dead cell, `o` an alive one, `$` ends a row and a number repeats what follows it |

### How it works

| Part | File | Holds |
|---|---|---|
| Rules, unchanged | `src/convey/life.py`, `cell_text.py` | `step`, `read_cells`, `format_cells`. |
| Bounded grid | `src/convey/web/bounded_grid.py` | The limits, the grid's size, and one generation on it: `life.step`, then the cells outside the grid are dropped, noting whether any were. |
| Patterns | `src/convey/web/patterns.py` | The patterns of the palette as named sets of cells. |
| JSON API | `src/convey/web/json_api.py` | Plain functions from a decoded request to an answer, with the checks. No HTTP. |
| Server | `src/convey/web/server.py` | `convey-web`: a standard-library HTTP server on `127.0.0.1` that serves the page's files and passes `/api/` requests to the JSON API. It keeps nothing between requests. |
| Page | `src/convey/web/page/` | `index.html`, `page.css` and the JavaScript modules below, served as they are in the repo. |

| Page module | Holds |
|---|---|
| `grid-state.js` | The page's state and each change to it, as functions that return a new state. |
| `grid-canvas.js` | Drawing the grid on one canvas, and turning a pointer position into a cell. |
| `life-server.js` | The four requests to the server. |
| `run-loop.js` | Go, pause and speed. |
| `pattern-palette.js` | The palette and its dragging. |
| `cells-text.js` | The cells text box and its buttons: Open file, Load, Save and Download. |
| `main.js` | Connecting the controls to the modules above. |

**One set of rules.** The page computes no generation and parses no cells text. Every
alive cell on the page lies far from the 64-bit edge, so `life.step` gives what the
command would compute, and dropping the cells born outside the grid after each
generation keeps the outside always dead.

**The path of one Step.** The page sends the grid's size and cells to
`POST /api/next-generation`. The server checks the request, `json_api` checks the size
and cells, and `bounded_grid.next_generation` calls `life.step` and drops the outside
cells. The answer holds the next cells and whether any birth was dropped. The page
applies it only if its cells have not changed since the request was sent, then redraws.
Go repeats this, one request per generation, with one request in flight at most.

### Requests

Bodies and answers are JSON, and a cell is `[x, y]`.

| Route | Request | Answer |
|---|---|---|
| `GET /api/setup` | none | `{limits, patterns}`: the limits of the table above and the patterns |
| `POST /api/next-generation` | `{width, height, cells}` | `{cells, born_outside}` |
| `POST /api/read-cells` | `{width, height, text}` | `{cells}` |
| `POST /api/write-cells` | `{cells}` | `{text}` |

The limits and the patterns are held once, in Python; the page reads them from
`/api/setup`. A request that fails a check is answered with `{"error": "..."}` and the
status in the table. `write-cells` is given no grid size, so it checks only that each
cell is a pair of whole numbers inside the 64-bit range.

| Refused when | Status |
|---|---|
| The body is not JSON of the route's shape, a size is outside the limits, a cell is outside the grid, or a coordinate is outside the 64-bit range | 400 |
| The request's `Host` is not `127.0.0.1` or `localhost` with the server's port | 403 |
| The path is not a route above or a file of the page | 404 |
| The body is larger than 8 megabytes | 413 |
| A POST is not `application/json` | 415 |

### Rules the build must hold

Each is checked by a test.

1. For made-up cells on small grids, `next_generation` equals a plain reference written
   in the test, in which every cell of the grid counts only its neighbours inside it.
2. For made-up cells and a number k, when no generation reports a dropped birth, k
   calls of `next_generation` equal `life.run(cells, k)`. When `life.step` gives a cell
   outside the grid, the dropped birth is reported.
3. The page has no rule code: with the next-generation request answered by a fixed
   marker cell, Step shows exactly that cell.
4. Reading and writing cells text through the server gives what `read_cells` and
   `format_cells` give, with the same error messages. Text saved from the page and
   passed to `convey --generations 0` prints the same text.
5. Sizes outside the limits, and cells outside the stated grid, are refused.
6. The server's socket is bound to `127.0.0.1`, and the refusals of the table above
   hold.
7. Only the page's own files are served; a path with `..` gets 404.
8. The existing tests pass unchanged, the change does not touch `cli.py`, `life.py`,
   `cell_text.py` or `render.py`, and importing `convey.cli` does not import
   `convey.web`.
9. `pyproject.toml` lists no runtime dependencies, and the built package holds every
   file of `page/` as it is in the repo.
10. Switching a cell twice restores the cells. After any edit the generation is 0 and
    the starting cells equal the cells shown. Reset restores them. Clear leaves none.
11. From generation g below N, Go sends exactly N minus g requests and stops at N. No
    request is sent before the last one is answered. An answer that arrives after
    Pause, Reset, Clear or an edit changes nothing.
12. A drop places every cell of the pattern or none. Each pattern's smallest x and y
    are 0. The glider after 4 generations is itself moved one cell in x and one in y.
13. For any grid size and window size where one pixel per cell fits, the drawn grid
    lies inside the window, and a point inside a cell's square maps to that cell.

### Tech stack

| Choice | What | Why |
|---|---|---|
| Server | Python's standard `http.server`, `json` and `importlib.resources` | The package keeps having no runtime dependencies. |
| Page | Plain HTML, CSS and JavaScript modules, with no framework and no build step | The package is installed from git on machines that may not have Node, so what is in the repo has to be what is served. |
| Drawing | One canvas | The largest grid has 250,000 cells, too many for an element each. |
| Dragging | The browser's own drag and drop | It needs no library. |
| Page checks, on development machines and CI only | Prettier, ESLint, `tsc --checkJs`, Vitest, and Playwright with an axe accessibility scan | The defaults of `docs/agents/CHECKS.md`, with `tsc` reading the JavaScript since there is no TypeScript to compile, and the axe scan in place of the React accessibility rules. |

### What it leaves out

- A heat map, of one run over time or of many runs.
- Random starting cells.
- Stepping backwards.
- Selecting cells already on the grid and moving them.
- A grid on the page that wraps around, or that shows part of the 64-bit grid.
- Zooming and panning.
- Putting the page on the internet.
- `--width` and `--height` for the `convey` command, to reproduce a run that reached
  the page's edge.

## Plan

Each step is one pull request, titled "Step N.M: ...". Each writes its tests first.
The documents change in the step that changes the behaviour they describe.

**Stage 1: the page's checks**

- [x] 1.1 Prettier, ESLint, `tsc --checkJs`, Vitest and Playwright with axe in
      `npm run check` and in CI, with `check:quick` leaving out Playwright. Proof: CI
      passes on this change alone, and an unformatted file fails locally.

**Stage 2: the server**

- [x] 2.1 `bounded_grid.py` and `patterns.py`. Proof: rules 1, 2, 5 and the pattern
      half of rule 12.
- [x] 2.2 `json_api.py`. Proof: rules 4 and 5 on plain dictionaries, with no server.
- [x] 2.3 `server.py`, the `convey-web` command and the packaging of `page/`, with a
      placeholder page. Proof: rules 6, 7, 8 and 9 against a server started in the
      test.

**Stage 3: the page**

- [x] 3.1 `grid-state.js`, `grid-canvas.js` and the page with the size inputs,
      drawing, the counters and Step. Proof: rules 10 and 13 in Vitest; in Playwright,
      a click switches a cell, a blinker turns after Step, rule 3, and the axe scan
      passes. With the first tests in place, Vitest's `passWithNoTests` and
      Playwright's `--pass-with-no-tests` are removed.
- [x] 3.2 `run-loop.js`: Go, Pause, the N and speed inputs, Reset and Clear. Proof:
      rule 11 in Vitest with a fake clock and a fake server; in Playwright, Go stops at
      N.
- [x] 3.3 The patterns palette, placed by dragging or clicking. Proof: in Playwright, a
      dragged glider adds its five cells at the drop cell, and a drop over the edge
      adds none.
- [x] 3.4 Cells text and the edge notice. Proof: in Playwright, load a glider, Go to
      N of 8 and Save; the text equals what `convey --generations 8` prints for the
      same input. Bad text shows the command's message. A glider run into the edge
      shows the notice.

**Stage 4: finish**

- [ ] 4.1 `docs/spec/web-page.md` and its entry in `docs/SPEC.md`, the two lines removed
      from "What it leaves out", `docs/TECH_STACK.md`, `docs/images/architecture.svg`,
      `README.md`, `docs/DECISIONS.md`. By hand, compare the page with
      `convey --render` on a glider, and say in the pull request what was compared.
      Then close this file.

## Open questions

None.

## Notes for the next session

Step 1.1 set up the page's checks: the Vitest tests go in `tests/page/`, the Playwright
tests in `tests/e2e/`, and the page's files in `src/convey/web/page/`. Step 2.1 added
`bounded_grid.py` (`LIMITS`, `check_size`, `check_cells_inside`, `next_generation`) and
`patterns.py` (`PATTERNS`, in palette order). Step 2.2 added `json_api.py`: an
`answer_...` function per route, `POST_ANSWERS` mapping the POST paths to them, and
every refusal raised as a ValueError for the server to answer with 400. Step 2.3 added
`server.py` and the `convey-web` command, with a placeholder `page/index.html`; the
server serves only files directly in `page/`, by exact name. Step 3.1 went in three pull
requests. Part 1 (PR 11) added `grid-state.js` (cells as "x,y" strings in a Set; each
change gets a new `version`) and `grid-canvas.js` (`fitGrid`, `cellAt`, `cellsOnLine`,
`drawGrid`), with their Vitest tests, and removed Vitest's `passWithNoTests`. Part 2 (PR
12) took PR 11's review points: a drag's line (`cellsOnLine`) covers every cell it
crosses, the same both ways, and `paintCells` paints a drag's cells at once. Part 3
added the page (`index.html`, `page.css`, `life-server.js`, `main.js`) with the size
inputs, drawing, the counters and Step, the Playwright tests in
`tests/e2e/grid-page.spec.js`, and removed Playwright's `--pass-with-no-tests`.
Playwright starts the server itself on port 8731 (`playwright.config.js`), with no
browser opened; its tests read the alive cells from the canvas's pixels. `main.js` is
left out of Vitest's coverage, since Playwright covers it. The look: light mode is ink
(#1F2F5C) on cool graph paper (#EEF2F5, lines #C9D4DD), dark mode a blueprint (#141B24,
lines #26323F, cells #9FD0F0); one sans family with tabular figures for the counters;
the grid sits against one quiet control column, below it on narrow screens. Step 3.2
added `run-loop.js` (`createRunLoop`, given the page's state, the server, the speed and
the clock as functions, so its Vitest tests use fakes), Go, Pause, Reset, Clear and the
N and speed inputs. Reset and Clear stop a run; the size inputs and drawing are disabled
while one goes. Step 3.3 added `pattern-palette.js` (`createPalette`, given the grid's
canvas and the page's functions, so its Vitest tests use fake elements), with
`placePattern` in `grid-state.js` and `drawOutline` in `grid-canvas.js`. A picked
pattern is unpicked once it is placed, stays picked when it does not fit, and Escape or
a second click on it unpicks it. The e2e helpers that read the canvas are in
`tests/e2e/canvas-cells.js`; since "Gosper glider gun" starts with "Go", tests find the
Go button and the Glider by exact name. Step 3.4 added `cells-text.js`
(`createCellsText`, given the page's functions and the two requests added to
`life-server.js`, so its Vitest tests use fakes) and the edge notice, shown while
`state.bornOutside` holds. Its Playwright test runs `uv run convey --generations 8` to
compare the saved text.
