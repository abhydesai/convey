"""Tests of splitting alive cells into groups of nearby cells."""

from convey.render import find_groups

HI = 2**63 - 1


def test_cells_near_each_other_form_one_group() -> None:
    cells = {(0, 0), (1, 1), (2, 0)}
    assert find_groups(cells) == [frozenset(cells)]


def test_two_groups_far_apart_are_split_and_ordered_by_top_left_corner() -> None:
    far = {(3000000000000, 3000000000000), (3000000000001, 3000000000001)}
    near_origin = {(1, 0), (2, 1)}
    assert find_groups(far | near_origin) == [frozenset(near_origin), frozenset(far)]


def test_cells_exactly_eight_apart_share_a_group_and_nine_apart_do_not() -> None:
    assert find_groups({(0, 0), (8, 8)}) == [frozenset({(0, 0), (8, 8)})]
    assert find_groups({(0, 0), (9, 0)}) == [frozenset({(0, 0)}), frozenset({(9, 0)})]
    assert find_groups({(0, 0), (0, -9)}) == [frozenset({(0, -9)}), frozenset({(0, 0)})]


def test_a_chain_of_near_cells_joins_cells_far_apart_into_one_group() -> None:
    chain = {(x, 0) for x in range(0, 81, 8)}
    assert find_groups(chain) == [frozenset(chain)]


def test_groups_with_the_same_x_are_ordered_by_y() -> None:
    groups = find_groups({(5, 100), (5, -100), (5, 0)})
    assert groups == [frozenset({(5, -100)}), frozenset({(5, 0)}), frozenset({(5, 100)})]


def test_cells_at_the_largest_coordinates_are_grouped() -> None:
    cells = {(HI, HI), (HI - 8, HI - 8)}
    assert find_groups(cells) == [frozenset(cells)]


def test_no_alive_cells_gives_no_groups() -> None:
    assert find_groups(set()) == []


def test_groups_with_the_same_top_left_corner_are_ordered_by_their_smallest_cell() -> (
    None
):
    lone = {(0, 0)}
    chain = {(0, 50), (8, 42), (16, 34), (24, 26), (32, 18), (40, 10), (48, 2), (50, 0)}
    expected = [frozenset(lone), frozenset(chain)]
    assert find_groups(lone | chain) == expected
    # A dict's keys keep their order, so this gives the cells in the reverse order.
    reverse = dict.fromkeys(sorted(chain | lone, reverse=True)).keys()
    assert find_groups(reverse) == expected
