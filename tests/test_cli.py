"""Tests of the convey command."""

from convey.cli import main


def test_the_command_exits_with_code_zero() -> None:
    assert main() == 0
