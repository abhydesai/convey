# convey

convey is a command-line program that runs Conway's Game of Life on a grid whose x and
y coordinates are signed 64-bit integers. It reads a list of alive cells, runs a given
number of generations, and prints the alive cells of the last one, as a list or as text
pictures.

## Running it

```
convey [FILE] --generations N [--render]
```

`FILE` holds one alive cell per line, written `(x, y)`. Without `FILE`, the cells are
read from standard input. `docs/spec/command.md` describes the input, the output and
the errors, and `docs/spec/rendering.md` describes the pictures `--render` prints.

## For coding agents

`AGENTS.md` is the entry point. It points to the spec, the tech stack, the coding
standards and the checks.
