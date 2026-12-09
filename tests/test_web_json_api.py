"""Tests of the page's requests, answered by plain functions without a server."""

from pathlib import Path
from typing import Any

import pytest

from convey.cell_text import CellTextError, format_cells
from convey.cli import main, read_input
from convey.web import json_api
from convey.web.patterns import PATTERNS

GLIDER = [[1, 0], [2, 1], [0, 2], [1, 2], [2, 2]]


def test_setup_holds_the_limits_and_the_patterns_in_palette_order() -> None:
    answer = json_api.answer_setup()
    assert answer["limits"]["width"] == {"smallest": 10, "largest": 500, "start": 50}
    assert [p["name"] for p in answer["patterns"]] == list(PATTERNS)
    assert answer["patterns"][0]["note"] == "Never changes"
    block = answer["patterns"][0]["cells"]
    assert block == [[0, 0], [0, 1], [1, 0], [1, 1]]


def test_next_generation_answers_the_next_cells_and_no_dropped_birth() -> None:
    answer = json_api.answer_next_generation({"width": 10, "height": 10, "cells": GLIDER})
    assert answer == {
        "cells": [[0, 1], [1, 2], [1, 3], [2, 1], [2, 2]],
        "born_outside": False,
    }


def test_next_generation_keeps_width_and_height_apart_on_a_grid_10_by_12() -> None:
    body = {"width": 10, "height": 12, "cells": [[1, 11], [2, 11], [3, 11]]}
    answer = json_api.answer_next_generation(body)
    assert answer == {"cells": [[2, 10], [2, 11]], "born_outside": True}


def test_next_generation_reports_a_birth_dropped_at_the_edge() -> None:
    body = {"width": 10, "height": 10, "cells": [[0, 0], [1, 0], [2, 0]]}
    answer = json_api.answer_next_generation(body)
    assert answer == {"cells": [[1, 0], [1, 1]], "born_outside": True}


@pytest.mark.parametrize(
    "body",
    [
        [],
        {"width": 10, "height": 10},
        {"width": 10, "height": 10, "cells": [], "extra": 1},
        {"width": "10", "height": 10, "cells": []},
        {"width": True, "height": 10, "cells": []},
        {"width": 10.5, "height": 10, "cells": []},
        {"width": 10, "height": 10, "cells": [[1, 2, 3]]},
        {"width": 10, "height": 10, "cells": [[1, "2"]]},
        {"width": 10, "height": 10, "cells": {"x": 1}},
        {"width": 10, "height": 10, "cells": [[True, 0]]},
    ],
)
def test_a_body_not_of_the_route_shape_is_refused(body: Any) -> None:
    with pytest.raises(json_api.BodyShapeError):
        json_api.answer_next_generation(body)


@pytest.mark.parametrize(
    ("answer", "body"),
    [
        (json_api.answer_read_cells, {"width": 10, "height": 10}),
        (json_api.answer_read_cells, {"width": 10, "height": 10, "text": "", "x": 1}),
        (json_api.answer_write_cells, {"cells": [[1]]}),
        (json_api.answer_write_cells, {"cells": [], "width": 10}),
    ],
)
def test_a_text_request_not_of_its_route_shape_is_refused(answer: Any, body: Any) -> None:
    with pytest.raises(json_api.BodyShapeError):
        answer(body)


@pytest.mark.parametrize(
    ("answer", "body", "message"),
    [
        (json_api.answer_next_generation, {"width": 501, "height": 10}, "width"),
        (json_api.answer_next_generation, {"width": 10, "height": 9}, "height"),
        (json_api.answer_read_cells, {"width": 9, "height": 10}, "width"),
    ],
)
def test_a_size_outside_the_limits_is_refused(
    answer: Any, body: dict[str, Any], message: str
) -> None:
    key = "cells" if answer is json_api.answer_next_generation else "text"
    body = {**body, key: [] if key == "cells" else ""}
    with pytest.raises(ValueError, match=f"{message} must be from 10 to 500"):
        answer(body)


def test_a_cell_outside_the_stated_grid_is_refused() -> None:
    with pytest.raises(ValueError, match="outside the grid"):
        json_api.answer_next_generation({"width": 10, "height": 10, "cells": [[10, 0]]})


@pytest.mark.parametrize(
    "text", ["\ufeff(2, 3)\r\n\n  ( 4 , 5 )  \n(2, 3)\n", "(2, 3)\r\r(4, 5)\r"]
)
def test_read_cells_gives_what_the_command_reads_from_a_file(
    text: str, tmp_path: Path
) -> None:
    path = tmp_path / "cells.txt"
    path.write_bytes(text.encode("utf-8"))
    answer = json_api.answer_read_cells({"width": 10, "height": 10, "text": text})
    assert answer == {"cells": [[2, 3], [4, 5]]}
    assert {tuple(cell) for cell in answer["cells"]} == read_input(str(path))


@pytest.mark.parametrize(
    "text",
    [
        "(1, 1)\n(1 2)\n",
        "(1, 1)\n\n(99999999999999999999, 0)\n",
        "x\n",
        "(1, 1)\r\n\r\n(1 2)\r\n",
        "(1, 1)\r(1 2)\r",
    ],
)
def test_read_cells_refuses_bad_text_with_the_command_message(
    text: str, tmp_path: Path
) -> None:
    path = tmp_path / "cells.txt"
    path.write_bytes(text.encode("utf-8"))
    with pytest.raises(CellTextError) as command_error:
        read_input(str(path))
    with pytest.raises(ValueError) as page_error:
        json_api.answer_read_cells({"width": 10, "height": 10, "text": text})
    assert str(page_error.value) == str(command_error.value)


def test_read_cells_refuses_text_that_is_not_a_string() -> None:
    with pytest.raises(ValueError, match="text must be a string"):
        json_api.answer_read_cells({"width": 10, "height": 10, "text": ["(1, 1)"]})


def test_read_cells_refuses_a_file_with_a_cell_outside_the_grid() -> None:
    body = {"width": 10, "height": 10, "text": "(1, 1)\n(3, 10)\n"}
    with pytest.raises(ValueError, match=r"\(3, 10\) is outside the grid"):
        json_api.answer_read_cells(body)


def test_write_cells_gives_what_the_command_writes() -> None:
    cells = [[3, 1], [-2, 5], [3, 0]]
    answer = json_api.answer_write_cells({"cells": cells})
    assert answer == {"text": format_cells({(3, 1), (-2, 5), (3, 0)})}


def test_write_cells_refuses_a_cell_outside_the_64_bit_range() -> None:
    with pytest.raises(ValueError, match="64-bit range"):
        json_api.answer_write_cells({"cells": [[2**63, 0]]})


def test_text_saved_from_the_page_is_printed_unchanged_by_the_command(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    text = json_api.answer_write_cells({"cells": GLIDER})["text"]
    path = tmp_path / "cells.txt"
    path.write_text(text, encoding="utf-8")
    assert main([str(path), "--generations", "0"]) == 0
    assert capsys.readouterr().out == text


def test_the_post_routes_name_the_three_answers() -> None:
    assert json_api.POST_ANSWERS == {
        "/api/next-generation": json_api.answer_next_generation,
        "/api/read-cells": json_api.answer_read_cells,
        "/api/write-cells": json_api.answer_write_cells,
    }
