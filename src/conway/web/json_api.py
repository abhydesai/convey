"""The page's requests as plain functions from a decoded JSON body to an answer.

Each answer function raises ValueError, with the message for the page, when the body
fails a check. The server answers that with status 400.
"""

import io
from collections.abc import Callable, Iterable
from dataclasses import asdict
from typing import Any

from conway.cell_text import format_cells, read_cells
from conway.life import Cell, is_in_range
from conway.web.bounded_grid import (
    LIMITS,
    check_cells_inside,
    check_size,
    next_generation,
)
from conway.web.patterns import NOTES, PATTERNS


class BodyShapeError(ValueError):
    """A request body that is not of its route's shape."""


# The checks below cover the normal ways a body goes wrong: a missing or extra key, a
# value of the wrong type, a cell that is not a pair of whole numbers. This is not an
# adversarial setting, and they do not try to cover every possible input.


def _fields(body: Any, keys: tuple[str, ...]) -> dict[str, Any]:
    """Return the body as a dictionary that holds exactly `keys`."""
    if not isinstance(body, dict) or sorted(body) != sorted(keys):
        raise BodyShapeError(f"The request must be a JSON object with {', '.join(keys)}.")
    return body


def _whole_number(value: Any, name: str) -> int:
    """Return `value` when it is a whole number; JSON true and false are not."""
    if not isinstance(value, int) or isinstance(value, bool):
        raise BodyShapeError(f"The {name} must be a whole number.")
    return value


def _cells(value: Any) -> frozenset[Cell]:
    """Return the cells of a JSON list of [x, y] pairs of whole numbers."""
    if not isinstance(value, list):
        raise BodyShapeError("The cells must be a list of [x, y] pairs.")
    cells = set()
    for cell in value:
        if not isinstance(cell, list) or len(cell) != 2:
            raise BodyShapeError("Each cell must be an [x, y] pair.")
        cells.add((_whole_number(cell[0], "x"), _whole_number(cell[1], "y")))
    return frozenset(cells)


def _sized_grid(body: dict[str, Any]) -> tuple[int, int]:
    """Return the width and height of the body, checked against the limits."""
    width = _whole_number(body["width"], "width")
    height = _whole_number(body["height"], "height")
    check_size(width, height)
    return width, height


def _as_json(cells: Iterable[Cell]) -> list[list[int]]:
    """Return cells as [x, y] lists, sorted by x and then by y."""
    return [[x, y] for x, y in sorted(cells)]


def answer_setup() -> dict[str, Any]:
    """Answer GET /api/setup: the limits of the settings and the palette's patterns."""
    return {
        "limits": {name: asdict(setting) for name, setting in LIMITS.items()},
        "patterns": [
            {"name": name, "note": NOTES[name], "cells": _as_json(cells)}
            for name, cells in PATTERNS.items()
        ],
    }


def answer_next_generation(body: Any) -> dict[str, Any]:
    """Answer POST /api/next-generation: the next cells, and whether a birth was lost."""
    fields = _fields(body, ("width", "height", "cells"))
    width, height = _sized_grid(fields)
    cells = _cells(fields["cells"])
    check_cells_inside(cells, width, height)
    generation = next_generation(cells, width, height)
    return {"cells": _as_json(generation.cells), "born_outside": generation.born_outside}


def answer_read_cells(body: Any) -> dict[str, Any]:
    """Answer POST /api/read-cells: the cells of the text, read as the command reads."""
    fields = _fields(body, ("width", "height", "text"))
    width, height = _sized_grid(fields)
    if not isinstance(fields["text"], str):
        raise BodyShapeError("The text must be a string.")
    # A StringIO with universal newlines gives the lines the command reads from a file.
    cells = read_cells(io.StringIO(fields["text"], newline=None))
    check_cells_inside(cells, width, height)
    return {"cells": _as_json(cells)}


def answer_write_cells(body: Any) -> dict[str, Any]:
    """Answer POST /api/write-cells: the cells as text, written as the command writes."""
    cells = _cells(_fields(body, ("cells",))["cells"])
    if not all(is_in_range(x) and is_in_range(y) for x, y in cells):
        raise ValueError("A cell is outside the 64-bit range.")
    return {"text": format_cells(cells)}


POST_ANSWERS: dict[str, Callable[[Any], dict[str, Any]]] = {
    "/api/next-generation": answer_next_generation,
    "/api/read-cells": answer_read_cells,
    "/api/write-cells": answer_write_cells,
}
