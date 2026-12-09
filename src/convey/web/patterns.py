"""The patterns of the page's palette, each as cells from its top-left corner, and a
note on what each does."""

from convey.life import Cell

# The Gosper glider gun is the 36 cells of the run-length text
# 24bo$22bobo$12b2o6b2o12b2o$11bo3bo4b2o12b2o$2o8bo5bo3b2o$2o8bo3bob2o4bobo$
# 10bo5bo7bo$11bo3bo$12b2o!, one row per line below.
GOSPER_GLIDER_GUN: frozenset[Cell] = frozenset(
    [
        (24, 0),
        (22, 1), (24, 1),
        (12, 2), (13, 2), (20, 2), (21, 2), (34, 2), (35, 2),
        (11, 3), (15, 3), (20, 3), (21, 3), (34, 3), (35, 3),
        (0, 4), (1, 4), (10, 4), (16, 4), (20, 4), (21, 4),
        (0, 5), (1, 5), (10, 5), (14, 5), (16, 5), (17, 5), (22, 5), (24, 5),
        (10, 6), (16, 6), (24, 6),
        (11, 7), (15, 7),
        (12, 8), (13, 8),
    ]
)  # fmt: skip

PATTERNS: dict[str, frozenset[Cell]] = {
    "Block": frozenset({(0, 0), (1, 0), (0, 1), (1, 1)}),
    "Blinker": frozenset({(0, 0), (1, 0), (2, 0)}),
    "Glider": frozenset({(0, 1), (1, 2), (2, 0), (2, 1), (2, 2)}),
    "R-pentomino": frozenset({(1, 0), (2, 0), (0, 1), (1, 1), (1, 2)}),
    "Diehard": frozenset({(6, 0), (0, 1), (1, 1), (1, 2), (5, 2), (6, 2), (7, 2)}),
    "Row of 6": frozenset((x, 0) for x in range(6)),
    "Gosper glider gun": GOSPER_GLIDER_GUN,
}

# What each pattern does, shown under its name in the palette.
NOTES: dict[str, str] = {
    "Block": "Never changes",
    "Blinker": "Flips every generation",
    "Glider": "Travels diagonally",
    "R-pentomino": "Long, messy growth",
    "Diehard": "Dies at generation 130",
    "Row of 6": "Dies at generation 12",
    "Gosper glider gun": "Fires a stream of gliders",
}
