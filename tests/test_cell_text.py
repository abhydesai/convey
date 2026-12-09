"""Tests of reading cells from text and writing them as a list."""

import pytest

from conway.cell_text import CellTextError, format_cells, read_cells

LO, HI = -(2**63), 2**63 - 1


def test_spaces_blank_lines_and_repeated_cells_are_accepted() -> None:
    lines = ["(1, 2)\n", "\n", "   \n", "  ( -3 ,4 )  \n", "(1,2)\n"]
    assert read_cells(lines) == {(1, 2), (-3, 4)}


def test_the_smallest_and_largest_coordinates_are_accepted() -> None:
    assert read_cells([f"({LO}, {HI})"]) == {(LO, HI)}


@pytest.mark.parametrize(
    "bad", ["1, 2", "(1 2)", "(1, 2", "(a, 2)", "(1, 2, 3)", "(1.5, 2)"]
)
def test_a_malformed_line_is_rejected_with_its_number_and_text(bad: str) -> None:
    with pytest.raises(CellTextError) as error:
        read_cells(["(0, 0)", "", bad])
    assert "line 3" in str(error.value)
    assert bad in str(error.value)


@pytest.mark.parametrize(
    "bad", [f"({HI + 1}, 0)", f"(0, {LO - 1})", f"(0, 1{'0' * 5000})"]
)
def test_an_out_of_range_coordinate_is_rejected_with_its_line_number(bad: str) -> None:
    with pytest.raises(CellTextError) as error:
        read_cells(["(0, 0)", bad])
    assert "line 2" in str(error.value)
    assert "range" in str(error.value)


def test_the_list_is_sorted_by_x_then_y() -> None:
    cells = {(2, 0), (-1, 5), (2, -3), (-1, -5)}
    assert format_cells(cells) == "(-1, -5)\n(-1, 5)\n(2, -3)\n(2, 0)\n"


def test_no_alive_cells_gives_an_empty_list() -> None:
    assert format_cells(set()) == ""


def test_reading_the_written_list_gives_the_same_cells() -> None:
    cells = {(LO, HI), (HI, LO), (0, 0), (-7, 12), (3000000000000, -1)}
    assert read_cells(format_cells(cells).splitlines()) == cells
