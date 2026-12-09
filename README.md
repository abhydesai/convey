# Conway's Game of Life

conway is a command-line program that runs Conway's Game of Life on a grid whose x and
y coordinates are signed 64-bit integers. It reads a list of alive cells, runs a given
number of generations, and prints the alive cells of the last one, as a list or as text
pictures. A second command, `conway-web`, opens a page in the browser where the
starting cells are drawn on a grid and the generations play as an animation.

## Installing it

conway needs Python 3.11 or later and [uv](https://docs.astral.sh/uv/). Install the
command with:

```
uv tool install git+https://github.com/abhydesai/conway
```

To run either command from a clone of this repo instead, put `uv run` before it in the
repo's folder: `uv run conway` and `uv run conway-web`.

## Running it

```
conway [FILE] --generations N [--render]
```

`FILE` holds one alive cell per line, written `(x, y)`. Without `FILE`, the cells are
read from standard input. For example, three cells in a row turn into a column after
one generation:

```
$ printf '(0, 1)\n(1, 1)\n(2, 1)\n' | conway --generations 1
(1, 0)
(1, 1)
(1, 2)
```

With `--render`, each group of nearby alive cells up to 100 by 100 is printed as a
picture, `#` for an alive cell:

```
$ printf '(0, 1)\n(1, 1)\n(2, 1)\n' | conway --generations 1 --render
group 1 of 1: 1 by 3, top-left (1, 0)
#
#
#
```

`docs/spec/command.md` describes the input, the output and the errors, and
`docs/spec/rendering.md` describes the pictures `--render` prints.

## The web page

```
conway-web [--port N]
```

From a clone of this repo, that is `uv run conway-web`.

It serves the page on `127.0.0.1`, opens it in the default browser and prints its
address. Ctrl-C stops it. On the page, cells are drawn by clicking and dragging, or
placed from a palette of patterns such as the glider, and Go plays the generations up to
generation N. The page's grid is at most 500 by 500 cells, and cells outside it are
always dead; the page says when a pattern reaches the edge, since from there the
`conway` command, whose grid is far larger, may give a different result. The cells text
box reads and writes the same `(x, y)` form as the command.

![A run on the page: a glider gun fires gliders across the grid for 120
generations](docs/images/web-page-run.gif)

The whole page, with the grid's size, the run's settings and the patterns on the left:

![The page with a glider gun at generation 100: the gun at the top left of the grid
and three gliders on their way to the lower right](docs/images/web-page.png)

`docs/spec/web-page.md` describes the page.

## Working on it

`CONTRIBUTING.md` says how to set up the checks and send a change.

## For coding agents

`AGENTS.md` is the entry point. It points to the spec, the tech stack, the coding
standards and the checks.
