"""Tests of the conway-web server, started on a free port inside each test."""

import argparse
import http.client
import json
import subprocess
import sys
import threading
import tomllib
import webbrowser
import zipfile
from collections.abc import Iterator
from pathlib import Path
from typing import Any

import pytest

from conway.web.server import main, make_server, open_browser, parse_port

REPO = Path(__file__).resolve().parent.parent
PAGE = REPO / "src" / "conway" / "web" / "page"


@pytest.fixture
def port() -> Iterator[int]:
    """Start the server on a free port, and stop it after the test."""
    server = make_server(0)
    thread = threading.Thread(
        target=server.serve_forever, kwargs={"poll_interval": 0.01}, daemon=True
    )
    thread.start()
    yield server.server_address[1]
    server.shutdown()
    server.server_close()


def request(
    port: int,
    method: str,
    path: str,
    body: bytes = b"",
    headers: dict[str, str] | None = None,
) -> tuple[int, bytes]:
    """Send one request and return the status and the body of the answer."""
    connection = http.client.HTTPConnection("127.0.0.1", port, timeout=5)
    sent = {"Content-Type": "application/json"} if method == "POST" else {}
    connection.request(method, path, body=body, headers={**sent, **(headers or {})})
    answer = connection.getresponse()
    result = answer.status, answer.read()
    connection.close()
    return result


def post_json(port: int, path: str, body: Any) -> tuple[int, Any]:
    """POST a JSON body and return the status and the decoded answer."""
    status, data = request(port, "POST", path, json.dumps(body).encode())
    return status, json.loads(data)


def test_the_socket_is_bound_to_127_0_0_1() -> None:
    server = make_server(0)
    try:
        assert server.server_address[0] == "127.0.0.1"
    finally:
        server.server_close()


def test_setup_answers_the_limits_and_patterns(port: int) -> None:
    status, data = request(port, "GET", "/api/setup")
    assert status == 200
    assert json.loads(data)["limits"]["speed"]["largest"] == 60


def test_next_generation_answers_through_the_server(port: int) -> None:
    body = {"width": 10, "height": 10, "cells": [[4, 5], [5, 5], [6, 5]]}
    assert post_json(port, "/api/next-generation", body) == (
        200,
        {"cells": [[5, 4], [5, 5], [5, 6]], "born_outside": False},
    )


def test_read_cells_answers_the_command_message_with_400(port: int) -> None:
    body = {"width": 10, "height": 10, "text": "(1, 1)\n(1 2)\n"}
    status, answer = post_json(port, "/api/read-cells", body)
    assert status == 400
    assert answer == {"error": "line 2: not a cell in the (x, y) form: (1 2)"}


@pytest.mark.parametrize(
    "body",
    [b"{not json", b"\xff\xfe", b"[]", b'{"width": 9, "height": 10, "cells": []}'],
)
def test_a_body_that_fails_a_check_gets_400(port: int, body: bytes) -> None:
    status, data = request(port, "POST", "/api/next-generation", body)
    assert status == 400
    assert "error" in json.loads(data)


def test_a_number_too_long_for_python_to_decode_gets_400(port: int) -> None:
    body = b'{"cells": [[1' + b"0" * 5000 + b", 0]]}"
    assert request(port, "POST", "/api/write-cells", body)[0] == 400


@pytest.mark.parametrize("host", ["example.com", "127.0.0.1:1", "localhost.evil:80"])
def test_a_host_other_than_this_server_gets_403(port: int, host: str) -> None:
    assert request(port, "GET", "/", headers={"Host": host})[0] == 403
    assert request(port, "POST", "/api/write-cells", b"{}", {"Host": host})[0] == 403


def test_localhost_with_the_server_port_is_accepted(port: int) -> None:
    assert request(port, "GET", "/", headers={"Host": f"localhost:{port}"})[0] == 200


@pytest.mark.parametrize(
    ("method", "path"),
    [
        ("GET", "/api/next-generation"),
        ("POST", "/api/setup"),
        ("GET", "/missing.js"),
        ("GET", "/../server.py"),
        ("GET", "/%2e%2e/server.py"),
        ("GET", "/../../cli.py"),
        ("GET", "/page/index.html"),
    ],
)
def test_a_path_that_is_not_a_route_or_a_page_file_gets_404(
    port: int, method: str, path: str
) -> None:
    assert request(port, method, path, b"{}")[0] == 404


def test_a_body_over_8_megabytes_gets_413(port: int) -> None:
    connection = http.client.HTTPConnection("127.0.0.1", port, timeout=5)
    connection.putrequest("POST", "/api/write-cells")
    connection.putheader("Content-Type", "application/json")
    connection.putheader("Content-Length", str(8 * 2**20 + 1))
    connection.endheaders()
    assert connection.getresponse().status == 413
    connection.close()


def test_a_post_with_a_query_string_is_answered_by_its_route(port: int) -> None:
    status, data = request(port, "POST", "/api/write-cells?x=1", b'{"cells": [[1, 2]]}')
    assert (status, json.loads(data)) == (200, {"text": "(1, 2)\n"})


def test_a_json_content_type_is_read_without_regard_to_case(port: int) -> None:
    headers = {"Content-Type": "Application/JSON; charset=UTF-8"}
    body = b'{"cells": []}'
    assert request(port, "POST", "/api/write-cells", body, headers)[0] == 200


def test_a_post_that_is_not_json_gets_415(port: int) -> None:
    headers = {"Content-Type": "text/plain"}
    assert request(port, "POST", "/api/write-cells", b"{}", headers)[0] == 415


def test_every_page_file_is_served_as_it_is_in_the_repo(port: int) -> None:
    files = [path for path in PAGE.iterdir() if path.is_file()]
    assert files
    for path in files:
        assert request(port, "GET", f"/{path.name}") == (200, path.read_bytes())
    assert request(port, "GET", "/") == (200, (PAGE / "index.html").read_bytes())


def test_importing_the_command_does_not_import_the_web_page() -> None:
    code = "import sys, conway.cli; print('conway.web' in sys.modules)"
    result = subprocess.run(
        [sys.executable, "-c", code], capture_output=True, text=True, check=True
    )
    assert result.stdout.strip() == "False"


def test_the_package_lists_no_runtime_dependencies() -> None:
    project = tomllib.loads((REPO / "pyproject.toml").read_text())["project"]
    assert project["dependencies"] == []
    assert project["scripts"]["conway-web"] == "conway.web.server:main"


def test_the_built_package_holds_every_page_file_as_it_is(tmp_path: Path) -> None:
    subprocess.run(
        ["uv", "build", "--wheel", "--out-dir", str(tmp_path), str(REPO)],
        capture_output=True,
        check=True,
    )
    (wheel,) = tmp_path.glob("*.whl")
    with zipfile.ZipFile(wheel) as package:
        for path in PAGE.iterdir():
            packaged = package.read(f"conway/web/page/{path.name}")
            assert packaged == path.read_bytes()


def test_the_command_prints_the_address_opens_it_and_stops_on_ctrl_c(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    opened: list[str] = []
    was_opened = threading.Event()

    def open_address(address: str) -> None:
        opened.append(address)
        was_opened.set()

    def interrupt(self: object) -> None:
        raise KeyboardInterrupt

    monkeypatch.setattr("webbrowser.open", open_address)
    monkeypatch.setattr("http.server.ThreadingHTTPServer.serve_forever", interrupt)
    assert main([]) == 0
    assert was_opened.wait(5)
    assert opened[0].startswith("http://127.0.0.1:")
    assert opened[0] in capsys.readouterr().out


def test_a_browser_that_cannot_be_opened_raises_no_error(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    def refuse(address: str) -> None:
        raise webbrowser.Error("no browser")

    monkeypatch.setattr("webbrowser.open", refuse)
    open_browser("http://127.0.0.1:1/")


def test_the_command_reports_a_port_in_use(capsys: pytest.CaptureFixture[str]) -> None:
    taken = make_server(0)
    try:
        assert main(["--port", str(taken.server_address[1])]) == 2
    finally:
        taken.server_close()
    assert capsys.readouterr().err.startswith("conway-web: ")


@pytest.mark.parametrize("text", ["0", "65536", "-1", "eighty"])
def test_a_port_outside_1_to_65535_is_refused(text: str) -> None:
    with pytest.raises(argparse.ArgumentTypeError):
        parse_port(text)
