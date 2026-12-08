"""The convey command: read alive cells, run generations, print the last one."""

import argparse
import sys
from collections.abc import Sequence

from convey.cell_text import CellTextError, format_cells, read_cells
from convey.life import Cell, run
from convey.render import render_groups

ERROR_EXIT_CODE = 2


def parse_generations(text: str) -> int:
    """Read the number of generations, a whole number of 0 or more.

    This covers the normal ways the number goes wrong (not a whole number, below 0); it
    does not try to cover every possible input.
    """
    try:
        generations = int(text)
    except ValueError:
        raise argparse.ArgumentTypeError(f"not a whole number: {text}") from None
    if generations < 0:
        raise argparse.ArgumentTypeError(f"must be 0 or more: {text}")
    return generations


def build_parser() -> argparse.ArgumentParser:
    """Build the parser of the command's arguments."""
    parser = argparse.ArgumentParser(
        prog="convey",
        description="Run Conway's Game of Life on a grid of signed 64-bit coordinates.",
    )
    parser.add_argument(
        "file", nargs="?", help="the file of alive cells; standard input without it"
    )
    parser.add_argument(
        "-g",
        "--generations",
        type=parse_generations,
        required=True,
        help="how many generations to run",
    )
    parser.add_argument(
        "--render",
        action="store_true",
        help="print text pictures of groups of nearby cells instead of the list",
    )
    return parser


def read_input(file: str | None) -> frozenset[Cell]:
    """Read the alive cells from the file, or from standard input without one.

    This covers the normal ways reading goes wrong (a missing or unreadable file, bytes
    that are not text, a line that is not a cell); it does not try to cover every
    possible input. Each raises `CellTextError` or `OSError`.
    """
    try:
        if file is None:
            return read_cells(sys.stdin)
        with open(file, encoding="utf-8") as lines:
            return read_cells(lines)
    except UnicodeDecodeError:
        raise OSError(f"{file or 'standard input'}: not text") from None


def main(argv: Sequence[str] | None = None) -> int:
    """Run the convey command and return its exit code."""
    args = build_parser().parse_args(argv)
    try:
        cells = read_input(args.file)
    except (CellTextError, OSError) as error:
        print(f"convey: {error}", file=sys.stderr)
        return ERROR_EXIT_CODE
    last = run(cells, args.generations)
    sys.stdout.write(render_groups(last) if args.render else format_cells(last))
    return 0
