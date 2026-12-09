"""Tests of drawing groups of alive cells as text pictures."""

from conway.render import render_groups


def test_one_group_is_drawn_over_its_smallest_rectangle() -> None:
    cells = {(1, 0), (1, 2), (2, 1), (2, 2), (3, 1)}
    assert render_groups(cells) == (
        "group 1 of 1: 3 by 3, top-left (1, 0)\n#..\n.##\n##.\n"
    )


def test_groups_are_separated_by_a_blank_line() -> None:
    cells = {(0, 0), (100, -5), (101, -5)}
    assert render_groups(cells) == (
        "group 1 of 2: 1 by 1, top-left (0, 0)\n#\n"
        "\n"
        "group 2 of 2: 2 by 1, top-left (100, -5)\n##\n"
    )


def test_a_group_at_the_size_limit_is_drawn() -> None:
    cells = {(i, i) for i in range(0, 100, 5)} | {(99, 99)}
    lines = render_groups(cells).splitlines()
    assert lines[0] == "group 1 of 1: 100 by 100, top-left (0, 0)"
    assert len(lines) == 101
    assert lines[1] == "#" + "." * 99
    assert lines[100] == "." * 99 + "#"


def test_a_group_one_cell_over_the_size_limit_is_listed_instead() -> None:
    cells = {(x, 7) for x in range(0, 101, 5)}
    lines = render_groups(cells).splitlines()
    assert lines[0] == "group 1 of 1: 101 by 1, top-left (0, 7), too large to draw"
    assert lines[1:] == [f"({x}, 7)" for x in range(0, 101, 5)]


def test_a_group_one_cell_over_the_height_limit_is_listed_instead() -> None:
    cells = {(3, y) for y in range(-50, 51, 5)}
    lines = render_groups(cells).splitlines()
    assert lines[0].endswith("1 by 101, top-left (3, -50), too large to draw")
    assert len(lines) == 1 + len(cells)


def test_no_alive_cells_prints_a_message() -> None:
    assert render_groups(set()) == "no alive cells\n"


def test_an_alive_cell_of_another_group_inside_the_rectangle_is_drawn_as_dead() -> None:
    lone = {(0, 0)}
    chain = {(0, 50), (8, 42), (16, 34), (24, 26), (32, 18), (40, 10), (48, 2), (50, 0)}
    pictures = render_groups(lone | chain).split("\n\n")
    chain_rows = pictures[1].splitlines()[1:]
    assert chain_rows[0] == "." * 50 + "#"
