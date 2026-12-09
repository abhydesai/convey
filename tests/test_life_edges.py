"""Tests of one generation at the edges and corners of the signed 64-bit range."""

import pytest

from conway.life import step

# Written out rather than imported, so a wrong limit in the code fails these tests.
LO, HI = -(2**63), 2**63 - 1


@pytest.mark.parametrize("x", [LO, HI])
def test_a_column_at_the_smallest_or_largest_x_becomes_two_cells(x: int) -> None:
    inner = x + 1 if x == LO else x - 1
    column = {(x, -1), (x, 0), (x, 1)}
    assert step(column) == {(x, 0), (inner, 0)}


@pytest.mark.parametrize("y", [LO, HI])
def test_a_row_at_the_smallest_or_largest_y_becomes_two_cells(y: int) -> None:
    inner = y + 1 if y == LO else y - 1
    row = {(-1, y), (0, y), (1, y)}
    assert step(row) == {(0, y), (0, inner)}


@pytest.mark.parametrize("x", [LO, HI])
@pytest.mark.parametrize("y", [LO, HI])
def test_a_two_by_two_square_in_a_corner_stays_the_same(x: int, y: int) -> None:
    dx = 1 if x == LO else -1
    dy = 1 if y == LO else -1
    square = {(x, y), (x + dx, y), (x, y + dy), (x + dx, y + dy)}
    assert step(square) == square
