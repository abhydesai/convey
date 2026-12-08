"""Tests of running several generations."""

from convey.life import MAX_COORDINATE, run

GLIDER = {(1, 0), (2, 1), (0, 2), (1, 2), (2, 2)}


def test_a_glider_after_four_generations_has_moved_one_cell_in_x_and_y() -> None:
    assert run(GLIDER, 4) == {(x + 1, y + 1) for x, y in GLIDER}


def test_a_glider_after_twenty_generations_has_moved_five_cells_in_x_and_y() -> None:
    assert run(GLIDER, 20) == {(x + 5, y + 5) for x, y in GLIDER}


def test_zero_generations_returns_the_input_cells() -> None:
    assert run(GLIDER, 0) == GLIDER


def test_a_glider_running_into_the_largest_x_stops_as_a_square_at_the_edge() -> None:
    start = {(MAX_COORDINATE - 4 + x, y) for x, y in GLIDER}
    square = {(MAX_COORDINATE - 1, 4), (MAX_COORDINATE - 1, 5)}
    square |= {(MAX_COORDINATE, 4), (MAX_COORDINATE, 5)}
    assert run(start, 40) == square
