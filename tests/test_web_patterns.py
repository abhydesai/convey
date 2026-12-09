"""Tests of the patterns in the page's palette."""

import re

from conway.life import Cell, run
from conway.web.patterns import NOTES, PATTERNS

GOSPER_GUN_TEXT = (
    "24bo$22bobo$12b2o6b2o12b2o$11bo3bo4b2o12b2o$2o8bo5bo3b2o$2o8bo3bob2o4bobo$"
    "10bo5bo7bo$11bo3bo$12b2o!"
)


def decode_run_length_text(text: str) -> frozenset[Cell]:
    """Return the cells of run-length text: b dead, o alive, $ next row."""
    cells: set[Cell] = set()
    x = y = 0
    for count, kind in re.findall(r"(\d*)([bo$!])", text):
        n = int(count or 1)
        if kind == "o":
            cells.update((x + i, y) for i in range(n))
        if kind in "bo":
            x += n
        elif kind == "$":
            x, y = 0, y + n
    return frozenset(cells)


def test_the_palette_holds_the_seven_patterns_in_order() -> None:
    assert list(PATTERNS) == [
        "Block",
        "Blinker",
        "Glider",
        "R-pentomino",
        "Diehard",
        "Row of 6",
        "Gosper glider gun",
    ]


def test_each_pattern_starts_at_x_zero_and_y_zero() -> None:
    for cells in PATTERNS.values():
        assert min(x for x, _ in cells) == 0
        assert min(y for _, y in cells) == 0


def test_the_glider_after_four_generations_is_itself_moved_one_cell_in_x_and_y() -> None:
    glider = PATTERNS["Glider"]
    assert run(glider, 4) == {(x + 1, y + 1) for x, y in glider}


def test_the_gosper_gun_holds_the_36_cells_of_its_run_length_text() -> None:
    gun = PATTERNS["Gosper glider gun"]
    assert len(gun) == 36
    assert gun == decode_run_length_text(GOSPER_GUN_TEXT)


def test_the_gosper_gun_after_30_generations_is_itself_plus_one_glider() -> None:
    gun = PATTERNS["Gosper glider gun"]
    after = run(gun, 30)
    assert gun <= after
    assert len(after - gun) == 5


def test_the_cells_of_the_small_patterns_match_the_spec() -> None:
    assert PATTERNS["Block"] == {(0, 0), (1, 0), (0, 1), (1, 1)}
    assert PATTERNS["Blinker"] == {(0, 0), (1, 0), (2, 0)}
    assert PATTERNS["Glider"] == {(0, 1), (1, 2), (2, 0), (2, 1), (2, 2)}
    assert PATTERNS["R-pentomino"] == {(1, 0), (2, 0), (0, 1), (1, 1), (1, 2)}
    diehard = {(6, 0), (0, 1), (1, 1), (1, 2), (5, 2), (6, 2), (7, 2)}
    assert PATTERNS["Diehard"] == diehard
    assert PATTERNS["Row of 6"] == {(x, 0) for x in range(6)}


def test_each_pattern_has_a_note_and_the_notes_hold_what_the_patterns_do() -> None:
    assert list(NOTES) == list(PATTERNS)
    assert run(PATTERNS["Block"], 7) == PATTERNS["Block"]
    assert run(PATTERNS["Blinker"], 2) == PATTERNS["Blinker"]
    assert len(run(PATTERNS["Diehard"], 129)) > 0
    assert run(PATTERNS["Diehard"], 130) == frozenset()
    assert len(run(PATTERNS["Row of 6"], 11)) > 0
    assert run(PATTERNS["Row of 6"], 12) == frozenset()
    gun = PATTERNS["Gosper glider gun"]
    assert len(run(gun, 30)) == len(gun) + 5
    r_pentomino = PATTERNS["R-pentomino"]
    assert run(r_pentomino, 1000) != run(r_pentomino, 1001)
