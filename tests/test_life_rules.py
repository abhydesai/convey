"""Tests of one generation of the Game of Life rules, away from the grid's edges."""

from conway.life import step


def test_a_two_by_two_square_stays_the_same() -> None:
    square = {(0, 0), (0, 1), (1, 0), (1, 1)}
    assert step(square) == square


def test_three_in_a_row_becomes_a_column_and_returns_to_a_row() -> None:
    row = {(-1, 0), (0, 0), (1, 0)}
    column = {(0, -1), (0, 0), (0, 1)}
    assert step(row) == column
    assert step(column) == row


def test_a_single_cell_dies() -> None:
    assert step({(5, -7)}) == set()


def test_an_empty_grid_stays_empty() -> None:
    assert step(set()) == set()


def test_a_cell_with_four_neighbours_dies_and_one_with_three_is_born() -> None:
    plus = {(0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)}
    assert step(plus) == {
        (-1, -1),
        (-1, 0),
        (-1, 1),
        (0, -1),
        (0, 1),
        (1, -1),
        (1, 0),
        (1, 1),
    }
