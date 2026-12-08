"""Tests of one generation on the page's grid, where cells outside it stay dead."""

import random

import pytest

from convey.life import Cell, run
from convey.web.bounded_grid import (
    LIMITS,
    check_cells_inside,
    check_size,
    next_generation,
)


def reference_next_generation(
    cells: frozenset[Cell], width: int, height: int
) -> frozenset[Cell]:
    """Apply the rules to every cell of the grid, counting only neighbours inside it."""
    after = set()
    for x in range(width):
        for y in range(height):
            count = sum(
                (x + dx, y + dy) in cells
                for dx in (-1, 0, 1)
                for dy in (-1, 0, 1)
                if (dx, dy) != (0, 0)
            )
            if count == 3 or (count == 2 and (x, y) in cells):
                after.add((x, y))
    return frozenset(after)


def made_up_cells(rng: random.Random, width: int, height: int) -> frozenset[Cell]:
    """Return about a third of the grid's cells, picked at random."""
    return frozenset(
        (x, y) for x in range(width) for y in range(height) if rng.random() < 0.35
    )


def test_next_generation_equals_a_reference_that_counts_only_neighbours_inside() -> None:
    rng = random.Random(7)
    for _ in range(40):
        width, height = rng.randint(10, 16), rng.randint(10, 16)
        cells = made_up_cells(rng, width, height)
        for _ in range(5):
            expected = reference_next_generation(cells, width, height)
            cells = next_generation(cells, width, height).cells
            assert cells == expected


def test_without_a_dropped_birth_k_generations_equal_the_command_rules() -> None:
    rng = random.Random(11)
    compared = 0
    for _ in range(200):
        start = frozenset(
            (rng.randint(8, 13), rng.randint(8, 13)) for _ in range(rng.randint(3, 14))
        )
        k = rng.randint(1, 6)
        cells, dropped = start, False
        for _ in range(k):
            generation = next_generation(cells, 22, 22)
            cells, dropped = generation.cells, dropped or generation.born_outside
        if not dropped:
            compared += 1
            assert cells == run(start, k)
    assert compared > 100


def test_a_blinker_on_the_top_row_reports_its_birth_above_the_grid_as_dropped() -> None:
    generation = next_generation(frozenset({(1, 0), (2, 0), (3, 0)}), 10, 10)
    assert generation.born_outside
    assert generation.cells == {(2, 0), (2, 1)}


def test_a_blinker_on_the_right_and_bottom_edges_reports_its_dropped_births() -> None:
    assert next_generation(frozenset({(9, 4), (9, 5), (9, 6)}), 10, 10).born_outside
    assert next_generation(frozenset({(4, 9), (5, 9), (6, 9)}), 10, 10).born_outside


def test_a_blinker_away_from_the_edges_reports_no_dropped_birth() -> None:
    generation = next_generation(frozenset({(4, 5), (5, 5), (6, 5)}), 10, 10)
    assert not generation.born_outside
    assert generation.cells == {(5, 4), (5, 5), (5, 6)}


@pytest.mark.parametrize("width, height", [(9, 100), (100, 9), (501, 100), (100, 501)])
def test_a_size_outside_the_limits_is_refused(width: int, height: int) -> None:
    with pytest.raises(ValueError, match="from 10 to 500"):
        check_size(width, height)


@pytest.mark.parametrize("width, height", [(10, 10), (500, 500), (10, 500)])
def test_a_size_at_the_limits_is_accepted(width: int, height: int) -> None:
    check_size(width, height)


@pytest.mark.parametrize("cell", [(10, 0), (0, 12), (-1, 0), (0, -1)])
def test_a_cell_outside_the_stated_grid_is_refused(cell: Cell) -> None:
    with pytest.raises(ValueError, match=r"outside the grid of 10 by 12"):
        check_cells_inside(frozenset({(0, 0), cell}), 10, 12)


def test_cells_in_the_corners_of_the_grid_are_accepted() -> None:
    check_cells_inside(frozenset({(0, 0), (9, 0), (0, 11), (9, 11)}), 10, 12)


def test_the_limits_hold_the_values_of_the_spec() -> None:
    assert LIMITS["width"].smallest == 10 and LIMITS["width"].largest == 500
    assert (LIMITS["generations"].largest, LIMITS["speed"].largest) == (10000, 60)
    assert all(s.smallest <= s.start <= s.largest for s in LIMITS.values())
