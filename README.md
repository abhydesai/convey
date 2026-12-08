# convey

convey is a command-line program that runs Conway's Game of Life on a grid whose x and
y coordinates are signed 64-bit integers. It reads a list of alive cells, runs a given
number of generations, and prints the alive cells of the last one, as a list or as text
pictures.

## Installing it

convey needs Python 3.11 or later and [uv](https://docs.astral.sh/uv/). Install the
command with:

```
uv tool install git+https://github.com/abhydesai/convey
```

To run it from a clone of this repo instead, use `uv run convey` in the repo's folder.

## Running it

```
convey [FILE] --generations N [--render]
```

`FILE` holds one alive cell per line, written `(x, y)`. Without `FILE`, the cells are
read from standard input. For example, three cells in a row turn into a column after
one generation:

```
$ printf '(0, 1)\n(1, 1)\n(2, 1)\n' | convey --generations 1
(1, 0)
(1, 1)
(1, 2)
```

With `--render`, each group of nearby alive cells up to 100 by 100 is printed as a
picture, `#` for an alive cell:

```
$ printf '(0, 1)\n(1, 1)\n(2, 1)\n' | convey --generations 1 --render
group 1 of 1: 1 by 3, top-left (1, 0)
#
#
#
```

`docs/spec/command.md` describes the input, the output and the errors, and
`docs/spec/rendering.md` describes the pictures `--render` prints.

## Working on it

`CONTRIBUTING.md` says how to set up the checks and send a change.

## For coding agents

`AGENTS.md` is the entry point. It points to the spec, the tech stack, the coding
standards and the checks.
