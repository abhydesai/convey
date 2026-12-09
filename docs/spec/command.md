# The command

```
conway [FILE] --generations N [--render]
```

| Part | Meaning |
|---|---|
| `FILE` | The file of alive cells. Without it, the cells are read from standard input. |
| `--generations N`, `-g N` | How many generations to run. Required. 0 prints the input cells. |
| `--render` | Print text pictures instead of the list. See [rendering.md](rendering.md). |

## Input

One cell per line, written `(x, y)`. Spaces around the numbers and brackets are
allowed. Blank lines are skipped. A cell listed twice counts once. `FILE` is read as
UTF-8, and a UTF-8 byte order mark at its start, which some editors write, is skipped.

## List output

The alive cells of the last generation, one `(x, y)` per line, sorted by x and then by
y. The output is valid input. When no cell is alive, nothing is printed.

Given this input:

```
(0, 1)
(1, 2)
(2, 0)
(2, 1)
(2, 2)
(-2000000000000, -2000000000000)
(-2000000000001, -2000000000001)
(3000000000000, 3000000000000)
(3000000000000, 3000000000001)
(3000000000001, 3000000000000)
(3000000000001, 3000000000001)
```

`conway --generations 1` prints:

```
(1, 0)
(1, 2)
(2, 1)
(2, 2)
(3, 1)
(3000000000000, 3000000000000)
(3000000000000, 3000000000001)
(3000000000001, 3000000000000)
(3000000000001, 3000000000001)
```

## Errors

The program stops, prints a message to standard error and exits with code 2, printing
nothing to standard output, when:

- a line is not a cell in the `(x, y)` form; the message gives the line number and the
  line
- a coordinate is outside the signed 64-bit range; the message gives the line number
- the file cannot be read
- `--generations` is missing, negative or not a whole number
