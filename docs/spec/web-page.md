# The web page

The page runs in the browser. The starting cells are drawn on a grid, and the
generations play as an animation. A second command, `conway-web`, serves the page from
the user's machine.

## The command

```
conway-web [--port N]
```

It starts a server on the user's machine, opens the page in the default browser and
prints the page's address. Without `--port` it takes a free port. If the browser cannot
be opened, the printed address still works. Ctrl-C stops it. The existing `conway`
command does not change.

## The grid

The page works on a grid whose width and height are set separately on the page. The
top-left cell is (0, 0); x grows to the right and y grows downward, as in the pictures
`conway --render` prints. Cells outside the grid are always dead: nothing is born
there, and a cell at the edge counts only its neighbours inside the grid.

| Setting | Smallest | Largest | When the page opens |
|---|---|---|---|
| Width, in cells | 10 | 500 | 50 |
| Height, in cells | 10 | 500 | 50 |
| Generations, N | 1 | 10000 | 100 |
| Speed, generations per second | 1 | 60 | 10 |

The page fits the whole grid in the window, at the largest whole number of pixels per
cell that fits. There is no zooming or panning.

## How the page is laid out

- A bar across the top holds what plays a run: Go, Step, Reset and Clear, the two
  counters, and "Cells as text", which opens the cells text over the grid.
- A rail on the left holds what sets a run up: the grid's size, N and speed, and the
  patterns.
- The grid sits against the rail, under the bar's buttons. The page is as wide as the
  rail and the grid's column, in the middle of the window.
- In a window of ordinary size nothing scrolls. In a narrow window the rail moves below
  the grid. In a window too short for the grid at one pixel a cell, the grid's sheet
  scrolls.
- The edge notice has its own two lines under the grid, kept free at all times, and a
  message is written over the foot of the grid, where it stays in view when the sheet
  is scrolled, until the next action, so neither changes the grid's size.
- An empty grid at generation 0 says how to start: draw cells or drag in a pattern,
  then press Go.

## What the page does

- **Size.** Width and height inputs. A value outside the limits is refused with a
  message. Making the grid smaller removes the alive cells outside the new size and
  says how many.
- **Generations and speed.** N and speed inputs. A value outside the limits is refused
  with a message, and so is an N below the generation shown.
- **Drawing.** A click switches a cell between alive and dead. A drag paints every cell
  it passes over with the state the first cell was switched to. "Clear" empties the
  grid.
- **Patterns.** A palette in the rail lists the patterns in the table below, each with
  a note on what it does when nothing is in its way, such as "Never changes" for the
  block; beside the grid's edge or other cells a pattern can end differently. Dragging
  one onto the grid and dropping it places the pattern with its top-left corner at the
  cell under the pointer. Picking one and then clicking the grid does the same, once;
  a pattern that does not fit stays picked for another try, and Escape or a second
  click on it unpicks it. In both, an outline of the pattern's cells
  follows the pointer, snapped to the grid. A pattern that would put any cell outside the
  grid is not placed, and its outline shows that it does not fit. Placing adds cells and
  removes none. A placed pattern is ordinary alive cells and cannot be picked up again.
- **Starting cells.** Any edit (a click, a drag, a placed pattern, applied text, a resize,
  Clear) makes the cells shown the starting cells at generation 0. Edits are disabled
  while a run is going.
- **Step.** Advances one generation. Disabled at generation N and while a run is going.
- **Go.** Runs from the current generation to generation N at the set speed, then
  stops. A run also stops at the generation where no cell is left alive, and the page
  says which; Go on a grid with no alive cells says there is nothing to run. While it
  runs the button reads "Pause" and stops the run at the generation
  shown. If the server is slower than the set speed, the run goes as fast as the
  answers arrive.
- **Reset.** Returns to the starting cells at generation 0.
- **Counters.** The generation as "37 of 100" and the number of alive cells.
- **Cells text.** A panel with a text box, "Open file", "Apply to grid", "Save file" and
  "Save starting cells". The box shows the cells on the grid in the command's `(x, y)`
  form, sorted by x and then y. It is filled when the panel opens and again when the
  grid changes; during a run, when the run pauses or ends. Text typed or pasted into it
  stays until it is applied or the panel is closed and opened again. "Apply to grid"
  replaces the grid's cells with the box's. It is disabled during a run, and until the
  box shows the grid's newest cells or the user has typed. "Open file" reads a file into
  the box and applies it. If the user types, opens another file or presses "Apply to
  grid" before the read ends, the file is dropped. A line that is not a cell shows the
  command's own message with its line number, and the grid does not change. Text with
  any cell outside the grid is not applied, with a message. "Save file" saves the cells
  on the grid as `cells.txt`, and "Save starting cells" saves generation 0's cells as
  `cells-start.txt`; neither saves text typed and not applied. The cells text's messages
  are written in its panel, which would cover the grid's foot on a small screen. They
  stay while the text is corrected, until the next button, change to the grid or
  setting, or until the panel is closed. An apply, a file or a save that fails after
  that says so under the grid.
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
| Row of 6 | (0, 0) (1, 0) (2, 0) (3, 0) (4, 0) (5, 0) |
| Gosper glider gun | The 36 cells of the run-length text `24bo$22bobo$12b2o6b2o12b2o$11bo3bo4b2o12b2o$2o8bo5bo3b2o$2o8bo3bob2o4bobo$10bo5bo7bo$11bo3bo$12b2o!`, where `b` is a dead cell, `o` an alive one, `$` ends a row and a number repeats what follows it |

## How it works

| Part | File | Holds |
|---|---|---|
| Rules, unchanged | `src/conway/life.py`, `cell_text.py` | `step`, `read_cells`, `format_cells`. |
| Bounded grid | `src/conway/web/bounded_grid.py` | The limits, the grid's size, and one generation on it: `life.step`, then the cells outside the grid are dropped, noting whether any were. |
| Patterns | `src/conway/web/patterns.py` | The patterns of the palette as named sets of cells, and a note on what each does. |
| JSON API | `src/conway/web/json_api.py` | Plain functions from a decoded request to an answer, with the checks. No HTTP. |
| Server | `src/conway/web/server.py` | `conway-web`: a standard-library HTTP server on `127.0.0.1` that serves the page's files and passes `/api/` requests to the JSON API. It keeps nothing between requests. |
| Page | `src/conway/web/page/` | `index.html`, `page.css` and the JavaScript modules below, served as they are in the repo. |

| Page module | Holds |
|---|---|
| `grid-state.js` | The page's state and each change to it, as functions that return a new state. |
| `grid-canvas.js` | Drawing the grid on one canvas, and turning a pointer position into a cell. |
| `life-server.js` | The four requests to the server. |
| `run-loop.js` | Go, pause and speed. |
| `pattern-palette.js` | The palette and its dragging. |
| `cells-text.js` | The cells text box and its buttons: Open file, Apply to grid, Save file and Save starting cells. |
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

## Requests

Bodies and answers are JSON, and a cell is `[x, y]`.

| Route | Request | Answer |
|---|---|---|
| `GET /api/setup` | none | `{limits, patterns}`: the limits of the table above and the patterns, each `{name, note, cells}` |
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

## What the tests check

Each of these is checked by a test.

1. For made-up cells on small grids, `next_generation` equals a plain reference written
   in the test, in which every cell of the grid counts only its neighbours inside it.
2. For made-up cells and a number k, when no generation reports a dropped birth, k
   calls of `next_generation` equal `life.run(cells, k)`. When `life.step` gives a cell
   outside the grid, the dropped birth is reported.
3. The page has no rule code: with the next-generation request answered by a fixed
   marker cell, Step shows exactly that cell.
4. Reading and writing cells text through the server gives what `read_cells` and
   `format_cells` give, with the same error messages. Text saved from the page and
   passed to `conway --generations 0` prints the same text.
5. Sizes outside the limits, and cells outside the stated grid, are refused.
6. The server's socket is bound to `127.0.0.1`, and the refusals of the table above
   hold.
7. Only the page's own files are served; a path with `..` gets 404.
8. Importing `conway.cli` does not import `conway.web`.
9. `pyproject.toml` lists no runtime dependencies, and the built package holds every
   file of `page/` as it is in the repo.
10. Switching a cell twice restores the cells. After any edit the generation is 0 and
    the starting cells equal the cells shown. Reset restores them. Clear leaves none.
11. From generation g below N, a run that keeps a cell alive sends exactly N minus g
    requests and stops at N. A run stops earlier at the generation where no cell is
    left alive, and Go on a grid with no alive cells sends no request. No request is
    sent before the last one is answered. An answer that arrives after Pause, Reset,
    Clear or an edit changes nothing.
12. A drop places every cell of the pattern or none. Each pattern's smallest x and y
    are 0. The glider after 4 generations is itself moved one cell in x and one in y.
13. For any grid size and window size where one pixel per cell fits, the drawn grid
    lies inside the window, and a point inside a cell's square maps to that cell.

## What it leaves out

- A heat map, of one run over time or of many runs.
- Random starting cells.
- Stepping backwards.
- Selecting cells already on the grid and moving them.
- A grid on the page that wraps around, or that shows part of the 64-bit grid.
- Zooming and panning.
- Putting the page on the internet.
- A layout for every window size. The page is built for a laptop or desktop window.
- `--width` and `--height` for the `conway` command, to reproduce a run that reached
  the page's edge.
