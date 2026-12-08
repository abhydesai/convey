"""The convey-web command: a server on 127.0.0.1 for the page's files and its requests.

The server keeps nothing between requests. Its checks cover the normal ways a request
goes wrong (another host, an unknown path, a body too large, not JSON, a body that
fails a check); this is not an adversarial setting, and they do not try to cover every
possible input.
"""

import argparse
import json
import sys
import threading
import webbrowser
from collections.abc import Sequence
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from importlib.resources import files
from typing import Any

from convey.web.json_api import POST_ANSWERS, answer_setup

ERROR_EXIT_CODE = 2
LARGEST_BODY = 8 * 2**20
CONTENT_TYPES = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
}


def page_file(path: str) -> bytes | None:
    """Return the bytes of the page's file at the URL path, or None if there is none.

    Only a file directly in `page/` matches, by its exact name, so `..` never does.
    """
    name = "index.html" if path == "/" else path.removeprefix("/")
    for entry in files("convey.web").joinpath("page").iterdir():
        if entry.is_file() and entry.name == name:
            return entry.read_bytes()
    return None


class PageRequestHandler(BaseHTTPRequestHandler):
    """Answer GET with the page's files or /api/setup, and POST with the JSON API."""

    def do_GET(self) -> None:
        """Serve /api/setup or one of the page's files."""
        if not self._host_is_this_server():
            return
        path = self.path.split("?", 1)[0]
        if path == "/api/setup":
            self._send_json(200, answer_setup())
            return
        content = None if path.startswith("/api/") else page_file(path)
        if content is None:
            self._send_json(404, {"error": f"Not found: {path}"})
            return
        name = "/index.html" if path == "/" else path
        suffix = name[name.rfind(".") :]
        self._send(200, content, CONTENT_TYPES.get(suffix, "application/octet-stream"))

    def do_POST(self) -> None:
        """Answer a POST to one of the JSON API's routes."""
        if not self._host_is_this_server():
            return
        path = self.path.split("?", 1)[0]
        answer = POST_ANSWERS.get(path)
        if answer is None:
            self._send_json(404, {"error": f"Not found: {path}"})
            return
        # A browser always sends a Content-Length of digits with a POST; a request
        # that does not is not one this local server is for, and is not answered.
        length = int(self.headers.get("Content-Length") or 0)
        if length > LARGEST_BODY:
            self._send_json(413, {"error": "The request is larger than 8 megabytes."})
            return
        content_type = self.headers.get("Content-Type", "").split(";")[0].strip().lower()
        if content_type != "application/json":
            self._send_json(415, {"error": "The request must be application/json."})
            return
        try:
            # A plain ValueError also covers bytes that are not UTF-8 and a number
            # too long for Python to convert.
            body = json.loads(self.rfile.read(length))
            self._send_json(200, answer(body))
        except ValueError as error:
            self._send_json(400, {"error": str(error)})

    def _host_is_this_server(self) -> bool:
        """Answer 403 and say False unless the Host header names this server.

        A browser sends the host and port of the address it opened; this compares with
        the two addresses the command prints and the user may type, and no others.
        """
        port = self.connection.getsockname()[1]
        if self.headers.get("Host") in (f"127.0.0.1:{port}", f"localhost:{port}"):
            return True
        self._send_json(403, {"error": "The request's host is not this server."})
        return False

    def _send_json(self, status: int, answer: dict[str, Any]) -> None:
        self._send(status, json.dumps(answer).encode(), "application/json")

    def _send(self, status: int, content: bytes, content_type: str) -> None:
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(content)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(content)

    def log_message(self, format: str, *args: Any) -> None:
        """Print nothing for each request; a run sends many."""


def open_browser(address: str) -> None:
    """Open the address in the default browser; the printed address works without it."""
    try:
        webbrowser.open(address)
    except webbrowser.Error:
        pass


def make_server(port: int) -> ThreadingHTTPServer:
    """Return the server bound to 127.0.0.1 on `port`, or on a free port for 0."""
    server = ThreadingHTTPServer(("127.0.0.1", port), PageRequestHandler)
    server.daemon_threads = True
    return server


def parse_port(text: str) -> int:
    """Read the port, a whole number from 1 to 65535."""
    if not text.isdigit() or not 1 <= int(text) <= 65535:
        raise argparse.ArgumentTypeError(f"not a port from 1 to 65535: {text}")
    return int(text)


def main(argv: Sequence[str] | None = None) -> int:
    """Run the convey-web command and return its exit code."""
    parser = argparse.ArgumentParser(
        prog="convey-web", description="Serve convey's web page on this machine."
    )
    parser.add_argument("--port", type=parse_port, default=0, help="the port to use")
    args = parser.parse_args(argv)
    try:
        server = make_server(args.port)
    except OSError as error:
        print(f"convey-web: {error}", file=sys.stderr)
        return ERROR_EXIT_CODE
    address = f"http://127.0.0.1:{server.server_address[1]}/"
    print(f"convey-web: the page is at {address} (Ctrl-C stops it)", flush=True)
    # Some launchers wait for the browser to close, so the server must not wait on it.
    threading.Thread(target=open_browser, args=(address,), daemon=True).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
    return 0
