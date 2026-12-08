"""The Game of Life rules on a grid whose coordinates are signed 64-bit integers."""

from collections import Counter
from collections.abc import Set as AbstractSet

Cell = tuple[int, int]

MIN_COORDINATE = -(2**63)
MAX_COORDINATE = 2**63 - 1

NEIGHBOUR_OFFSETS = tuple(
    (dx, dy) for dx in (-1, 0, 1) for dy in (-1, 0, 1) if (dx, dy) != (0, 0)
)


def is_in_range(value: int) -> bool:
    """Say whether a coordinate lies inside the signed 64-bit range."""
    return MIN_COORDINATE <= value <= MAX_COORDINATE


def step(alive: AbstractSet[Cell]) -> frozenset[Cell]:
    """Return the alive cells of the generation after `alive`."""
    counts: Counter[Cell] = Counter()
    for x, y in alive:
        for dx, dy in NEIGHBOUR_OFFSETS:
            # Python integers do not overflow, so a neighbour past the edge is computed
            # and then left out, which keeps cells outside the range dead.
            nx, ny = x + dx, y + dy
            if is_in_range(nx) and is_in_range(ny):
                counts[(nx, ny)] += 1
    return frozenset(
        cell
        for cell, count in counts.items()
        if count == 3 or (count == 2 and cell in alive)
    )


def run(alive: AbstractSet[Cell], generations: int) -> frozenset[Cell]:
    """Return the alive cells after `generations` generations from `alive`."""
    current = frozenset(alive)
    for _ in range(generations):
        current = step(current)
    return current
