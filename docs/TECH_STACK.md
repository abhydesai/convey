# Tech stack

The main technology choices for this repo: one line per choice, saying what it is and why
it was chosen, for example the language and framework of the frontend and of the backend,
the database, and where the app is hosted. The dependency files list every package, so
this file lists only the choices a change should not go against. The test, lint and format
tools are in `docs/agents/CHECKS.md`.

Update it in the same change that adds or replaces a choice.

## Choices

- Language: Python 3.11 or later. Its integers do not overflow, so a neighbour of a cell
  at the edge of the 64-bit range can be computed and then checked against the range.
- Runtime dependencies: none. The program uses the standard library only: a set, a
  counter and an argument parser.
- Packaging: `pyproject.toml` with the `convey` and `convey-web` commands, managed and
  run with uv.
- Hosting: none. The program runs on the user's machine.
- Web server: Python's standard `http.server`, `json` and `importlib.resources`, so the
  package keeps having no runtime dependencies.
- Web page: plain HTML, CSS and JavaScript modules, with no framework and no build step.
  The package is installed from git on machines that may not have Node, so what is in
  the repo has to be what is served.
- Drawing the grid: one canvas. The largest grid has 250,000 cells, too many for an
  element each.
- Dragging patterns: the browser's own drag and drop, which needs no library.
