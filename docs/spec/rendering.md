# Rendering

With `--render`, the alive cells of the last generation are split into groups and each
group is drawn as its own picture: `#` for an alive cell of the group, `.` for any other
cell. In a picture, x grows to the right and y grows downward, as in the common Life
file formats.

## Groups

Two alive cells belong to the same group when they are near each other, or when a chain
of alive cells, each near the next, connects them.

| Limit | Value |
|---|---|
| Two cells are near when their x values and their y values each differ by at most | 8 |
| Largest width and largest height of a group that is drawn | 100 |

## Output

A picture covers exactly the smallest rectangle that holds the group. Above each
picture a line gives the group's number, the rectangle's size and the coordinates of
its top-left corner. Groups are printed in order of their top-left corner, by x and
then by y, with a blank line between them. Groups with the same top-left corner are
ordered by their smallest cell, by x and then by y.

With the input shown in [command.md](command.md), `convey --generations 1 --render`
prints:

```
group 1 of 2: 3 by 3, top-left (1, 0)
#..
.##
##.

group 2 of 2: 2 by 2, top-left (3000000000000, 3000000000000)
##
##
```

A group wider or taller than the limit is not drawn. Its header line ends with
`, too large to draw`, as in `group 1 of 1: 101 by 1, top-left (0, 7), too large to
draw`, and its cells follow as a list in the form of the list output.

When no cell is alive, the program prints `no alive cells`.

## How groups are found

Each alive cell is placed in a square bucket whose side is the "near" limit. A cell can
only be near cells in its own bucket and the eight around it, so each cell is compared
with those only. Cells found near each other are merged into one group with a
union-find structure.
