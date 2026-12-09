"""Reading alive cells from text and writing them as a list."""

import re
from collections.abc import Iterable
from collections.abc import Set as AbstractSet

from conway.life import Cell, is_in_range

CELL_LINE = re.compile(r"\s*\(\s*(-?[0-9]+)\s*,\s*(-?[0-9]+)\s*\)\s*")


class CellTextError(ValueError):
    """A line of input that is not an alive cell on the grid."""


def read_cells(lines: Iterable[str]) -> frozenset[Cell]:
    """Read alive cells written one `(x, y)` per line, skipping blank lines.

    This covers the normal ways a line goes wrong: a line not in the `(x, y)` form, and
    a coordinate outside the signed 64-bit range. It does not try to cover every
    possible input.
    """
    cells: set[Cell] = set()
    for number, line in enumerate(lines, start=1):
        if number == 1:
            # Some editors start a UTF-8 file with a byte order mark.
            line = line.removeprefix("\ufeff")
        if line.strip():
            cells.add(_read_cell(line, number))
    return frozenset(cells)


def _read_cell(line: str, number: int) -> Cell:
    match = CELL_LINE.fullmatch(line)
    if match is None:
        raise CellTextError(
            f"line {number}: not a cell in the (x, y) form: {line.strip()}"
        )
    try:
        x, y = int(match[1]), int(match[2])
    except ValueError:
        # Python refuses to convert a number thousands of digits long; it is out of range.
        raise CellTextError(
            f"line {number}: a coordinate is outside the 64-bit range"
        ) from None
    if not (is_in_range(x) and is_in_range(y)):
        raise CellTextError(f"line {number}: a coordinate is outside the 64-bit range")
    return (x, y)


def format_cells(cells: AbstractSet[Cell]) -> str:
    """Write cells one `(x, y)` per line, sorted by x and then by y."""
    return "".join(f"({x}, {y})\n" for x, y in sorted(cells))
