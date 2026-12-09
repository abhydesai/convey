"""Splitting alive cells into groups of nearby cells and drawing each as text."""

from collections import defaultdict
from collections.abc import Set as AbstractSet

from conway.cell_text import format_cells
from conway.life import NEIGHBOUR_OFFSETS, Cell

# Two cells are near when their x values and their y values each differ by at most this.
NEAR_LIMIT = 8

# The largest width and largest height of a group that is drawn.
DRAW_LIMIT = 100


def find_groups(cells: AbstractSet[Cell]) -> list[frozenset[Cell]]:
    """Split cells into groups of cells joined by chains of near cells.

    The groups are ordered by their top-left corner, by x and then by y, and groups
    with the same corner by their smallest cell.
    """
    # A bucket's side is the near limit, so a cell's near cells are all in its own
    # bucket or one of the eight around it.
    buckets: defaultdict[Cell, list[Cell]] = defaultdict(list)
    for x, y in cells:
        buckets[(x // NEAR_LIMIT, y // NEAR_LIMIT)].append((x, y))
    parent = {cell: cell for cell in cells}
    for (bx, by), members in buckets.items():
        for dx, dy in ((0, 0), *NEIGHBOUR_OFFSETS):
            for cell in members:
                for other in buckets.get((bx + dx, by + dy), ()):
                    if _are_near(cell, other):
                        _union(parent, cell, other)
    groups: defaultdict[Cell, set[Cell]] = defaultdict(set)
    for cell in cells:
        groups[_find(parent, cell)].add(cell)
    return sorted(
        (frozenset(group) for group in groups.values()),
        key=lambda group: (top_left(group), min(group)),
    )


def top_left(group: AbstractSet[Cell]) -> Cell:
    """Return the top-left corner of the smallest rectangle that holds the group."""
    return (min(x for x, _ in group), min(y for _, y in group))


def _are_near(a: Cell, b: Cell) -> bool:
    return abs(a[0] - b[0]) <= NEAR_LIMIT and abs(a[1] - b[1]) <= NEAR_LIMIT


def _find(parent: dict[Cell, Cell], cell: Cell) -> Cell:
    root = cell
    while parent[root] != root:
        root = parent[root]
    while parent[cell] != root:
        parent[cell], cell = root, parent[cell]
    return root


def _union(parent: dict[Cell, Cell], a: Cell, b: Cell) -> None:
    parent[_find(parent, a)] = _find(parent, b)


def render_groups(cells: AbstractSet[Cell]) -> str:
    """Draw each group of alive cells as a picture, or list it when it is too large."""
    if not cells:
        return "no alive cells\n"
    groups = find_groups(cells)
    return "\n".join(
        _render_group(group, number, len(groups))
        for number, group in enumerate(groups, start=1)
    )


def _render_group(group: frozenset[Cell], number: int, count: int) -> str:
    left, top = top_left(group)
    width = max(x for x, _ in group) - left + 1
    height = max(y for _, y in group) - top + 1
    header = f"group {number} of {count}: {width} by {height}, top-left ({left}, {top})"
    if width > DRAW_LIMIT or height > DRAW_LIMIT:
        return f"{header}, too large to draw\n{format_cells(group)}"
    rows = (
        "".join("#" if (x, y) in group else "." for x in range(left, left + width))
        for y in range(top, top + height)
    )
    return header + "\n" + "".join(row + "\n" for row in rows)
