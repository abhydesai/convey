# Spec

How the whole app works. Update it in the same change that alters how the app works.

## Keeping this file short

This file stays an overview that can be read in one sitting. When a section grows past
about a page, move its detail to `docs/spec/<area>.md` and leave here a short summary with
a link to that file. A reader starts here and opens only the area files the task needs.

## What each section holds

- "What the app does": what the app is, who it is for and what it does for them.
- "How it works": the main parts of the app and how they connect, with an architecture
  diagram of the app whose file is in `docs/images/`.
- "Areas": one entry per area, with a short summary and a link to its file in
  `docs/spec/` if it has one.

## What the app does

convey is a command-line program that runs Conway's Game of Life on a grid whose x and
y coordinates are signed 64-bit integers. The command is for one person at a terminal. It reads a
list of alive cells, runs a given number of generations, and prints the alive cells of
the last one, as a list or as text pictures.

A second command, `convey-web`, serves a page in the browser on the same machine. On
the page the starting cells are drawn on a grid of at most 500 by 500 cells, and the
generations play as an animation.

### The game

Each cell of the grid is alive or dead. A cell's neighbours are the eight cells that
touch it, including diagonally. One generation applies these rules to every cell at the
same moment:

- an alive cell with 2 or 3 alive neighbours stays alive; otherwise it dies
- a dead cell with exactly 3 alive neighbours becomes alive

### The grid

x and y each run from the smallest to the largest signed 64-bit integer. Cells outside
that range do not exist: nothing is born there, and a cell at the edge counts only its
neighbours inside the range. The grid does not wrap around.

### What it leaves out

- Hashlife or any other way of skipping generations.
- Drawing the cells to an image file.
- Other file formats, such as Life 1.06 or RLE.
- Printing generations other than the last, in the `convey` command.
- A grid that wraps around or extends beyond the 64-bit range.
- Rule sets other than Conway's.

## How it works

![The parts of convey and the order data passes through them](images/architecture.svg)

The program stores the set of alive cells and nothing else, so memory and time grow
with the number of alive cells and not with the size of the grid.

| File | Holds |
|---|---|
| `src/convey/cli.py` | The command: arguments, reading, running, printing, errors. |
| `src/convey/cell_text.py` | Reading cells from text and writing them as a list. |
| `src/convey/life.py` | The range limits, `step` (one generation) and `run` (N generations). |
| `src/convey/render.py` | Splitting cells into groups and drawing the pictures. |
| `src/convey/web/` | The `convey-web` server, its JSON API and the page. |

**One generation.** For every alive cell, `step` adds one to a counter for each of its
neighbours that lies inside the range. The next generation is every cell whose count is
3, plus every alive cell whose count is 2. Dead cells with no alive neighbour never
enter the counter.

## Areas

- **The command.** `convey [FILE] --generations N [--render]`: the input form, the list
  output and the errors. See [spec/command.md](spec/command.md).
- **Rendering.** With `--render`, alive cells are split into groups of nearby cells and
  each group is drawn as a text picture. See [spec/rendering.md](spec/rendering.md).
- **The web page.** `convey-web [--port N]` serves a page where the starting cells are
  drawn on a bounded grid and the generations play. The server computes each generation
  with `life.step`, so the page holds no rule code. See
  [spec/web-page.md](spec/web-page.md).
