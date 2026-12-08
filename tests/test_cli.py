"""Tests of the convey command: input from a file or standard input, and the errors."""

import io
from pathlib import Path

import pytest

from convey.cli import main

Capture = pytest.CaptureFixture[str]


def run_command(args: list[str], capsys: Capture) -> tuple[int, str, str]:
    """Run the command and return its exit code, standard output and standard error."""
    try:
        code = main(args)
    except SystemExit as stop:
        code = stop.code if isinstance(stop.code, int) else 1
    out, err = capsys.readouterr()
    return code, out, err


def test_cells_are_read_from_a_file(tmp_path: Path, capsys: Capture) -> None:
    path = tmp_path / "cells.txt"
    path.write_text("(0, 1)\n(1, 1)\n(2, 1)\n")
    result = run_command([str(path), "-g", "1"], capsys)
    assert result == (0, "(1, 0)\n(1, 1)\n(1, 2)\n", "")


def test_cells_are_read_from_standard_input(
    monkeypatch: pytest.MonkeyPatch, capsys: Capture
) -> None:
    monkeypatch.setattr("sys.stdin", io.StringIO("(5, 5)\n(5, 6)\n"))
    assert run_command(["--generations", "0"], capsys) == (0, "(5, 5)\n(5, 6)\n", "")


@pytest.mark.parametrize(
    ("text", "args"),
    [
        ("(1 2)\n", ["-g", "1"]),
        (f"({2**63}, 0)\n", ["-g", "1"]),
        ("(0, 0)\n", []),
        ("(0, 0)\n", ["-g", "-1"]),
        ("(0, 0)\n", ["-g", "two"]),
        ("(0, 0)\n", ["-g", "1.5"]),
    ],
)
def test_each_input_or_argument_error_exits_with_code_2_and_no_output(
    text: str, args: list[str], tmp_path: Path, capsys: Capture
) -> None:
    path = tmp_path / "cells.txt"
    path.write_text(text)
    code, out, err = run_command([str(path), *args], capsys)
    assert (code, out) == (2, "")
    assert err


def test_a_file_that_starts_with_a_byte_order_mark_is_read(
    tmp_path: Path, capsys: Capture
) -> None:
    path = tmp_path / "cells.txt"
    path.write_bytes(b"\xef\xbb\xbf(0, 0)\r\n(0, 1)\r\n")
    assert run_command([str(path), "-g", "0"], capsys) == (0, "(0, 0)\n(0, 1)\n", "")


def test_standard_input_that_starts_with_a_byte_order_mark_is_read(
    monkeypatch: pytest.MonkeyPatch, capsys: Capture
) -> None:
    stdin = io.TextIOWrapper(io.BytesIO(b"\xef\xbb\xbf(0, 0)\n"), encoding="utf-8")
    monkeypatch.setattr("sys.stdin", stdin)
    assert run_command(["-g", "0"], capsys) == (0, "(0, 0)\n", "")


def test_a_file_that_cannot_be_read_exits_with_code_2_and_no_output(
    tmp_path: Path, capsys: Capture
) -> None:
    code, out, err = run_command([str(tmp_path / "missing.txt"), "-g", "1"], capsys)
    assert (code, out) == (2, "")
    assert "missing.txt" in err


def test_a_file_that_is_not_text_exits_with_code_2_and_no_output(
    tmp_path: Path, capsys: Capture
) -> None:
    path = tmp_path / "cells.bin"
    path.write_bytes(b"\xff\xfe\x00(0, 0)")
    code, out, err = run_command([str(path), "-g", "1"], capsys)
    assert (code, out) == (2, "")
    assert err


def test_standard_input_that_is_not_text_exits_with_code_2_and_no_output(
    monkeypatch: pytest.MonkeyPatch, capsys: Capture
) -> None:
    stdin = io.TextIOWrapper(io.BytesIO(b"\xff\xfe(0, 0)\n"), encoding="utf-8")
    monkeypatch.setattr("sys.stdin", stdin)
    code, out, err = run_command(["-g", "1"], capsys)
    assert (code, out) == (2, "")
    assert "standard input" in err


SAMPLE_INPUT = """\
(0, 1)
(1, 2)
(2, 0)
(2, 1)
(2, 2)
(-2000000000000, -2000000000000)
(-2000000000001, -2000000000001)
(3000000000000, 3000000000000)
(3000000000000, 3000000000001)
(3000000000001, 3000000000000)
(3000000000001, 3000000000001)
"""

SAMPLE_OUTPUT = """\
(1, 0)
(1, 2)
(2, 1)
(2, 2)
(3, 1)
(3000000000000, 3000000000000)
(3000000000000, 3000000000001)
(3000000000001, 3000000000000)
(3000000000001, 3000000000001)
"""


def test_one_generation_of_the_spec_sample_gives_the_spec_output(
    monkeypatch: pytest.MonkeyPatch, capsys: Capture
) -> None:
    monkeypatch.setattr("sys.stdin", io.StringIO(SAMPLE_INPUT))
    assert run_command(["--generations", "1"], capsys) == (0, SAMPLE_OUTPUT, "")


SAMPLE_PICTURES = """\
group 1 of 2: 3 by 3, top-left (1, 0)
#..
.##
##.

group 2 of 2: 2 by 2, top-left (3000000000000, 3000000000000)
##
##
"""


def test_one_generation_of_the_spec_sample_with_render_gives_the_spec_pictures(
    monkeypatch: pytest.MonkeyPatch, capsys: Capture
) -> None:
    monkeypatch.setattr("sys.stdin", io.StringIO(SAMPLE_INPUT))
    result = run_command(["--generations", "1", "--render"], capsys)
    assert result == (0, SAMPLE_PICTURES, "")
