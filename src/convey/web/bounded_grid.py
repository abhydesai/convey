"""The page's grid: its limits, its checks, and one generation in which cells outside
the grid stay dead."""

from collections.abc import Set as AbstractSet
from dataclasses import dataclass
from typing import NamedTuple

from convey.life import Cell, step


@dataclass(frozen=True)
class Setting:
    """The range of one setting on the page, and its value when the page opens."""

    smallest: int
    largest: int
    start: int


LIMITS = {
    "width": Setting(10, 500, 100),
    "height": Setting(10, 500, 100),
    "generations": Setting(1, 10000, 100),
    "speed": Setting(1, 60, 10),
}


class Generation(NamedTuple):
    """The cells of a generation, and whether a birth outside the grid was dropped."""

    cells: frozenset[Cell]
    born_outside: bool


# The two checks cover a size or a cell out of range. That the values are whole
# numbers is checked earlier, where a request is decoded.


def check_size(width: int, height: int) -> None:
    """Raise ValueError when the width or the height is outside its limits."""
    for name, value in (("width", width), ("height", height)):
        setting = LIMITS[name]
        if not setting.smallest <= value <= setting.largest:
            raise ValueError(
                f"The {name} must be from {setting.smallest} to {setting.largest} "
                f"cells, not {value}."
            )


def check_cells_inside(cells: AbstractSet[Cell], width: int, height: int) -> None:
    """Raise ValueError naming a cell that lies outside the grid of the given size."""
    for x, y in sorted(cells):
        if not (0 <= x < width and 0 <= y < height):
            raise ValueError(
                f"The cell ({x}, {y}) is outside the grid of {width} by {height} cells."
            )


def next_generation(cells: AbstractSet[Cell], width: int, height: int) -> Generation:
    """Return the generation after `cells` on the grid, dropping the cells born outside.

    The cells given must lie inside the grid, as `check_cells_inside` makes sure.
    """
    after = step(cells)
    inside = frozenset((x, y) for x, y in after if 0 <= x < width and 0 <= y < height)
    return Generation(inside, len(inside) < len(after))
