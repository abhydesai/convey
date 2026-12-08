# Build convey

Status: in progress

## What and why

Build the first version of convey as `docs/SPEC.md` describes it: the rules on the
64-bit grid, the command with list output, and rendering.

## Spec

The behaviour is in `docs/SPEC.md`, `docs/spec/command.md` and `docs/spec/rendering.md`.
The tests below are what the build has to pass.

| Area | Cases |
|---|---|
| Rules | A 2 by 2 square stays the same. Three cells in a row become a column and return to a row. The five-cell glider, after 4 generations, is the same shape moved one cell in x and one in y. A single cell dies. An empty grid stays empty. |
| Edges | A column of three cells at the largest x becomes two cells, and none is born beyond the range. The same at the smallest x, the largest y and the smallest y. A 2 by 2 square in each of the four corners stays the same. |
| Sample | One generation on the input in `docs/spec/command.md` gives the list shown there. |
| Input | Spaces, blank lines and repeated cells are accepted. A malformed line and an out-of-range coordinate are each rejected with their line number. |
| List output | Feeding the output back in gives the same cells. |
| Rendering | One group; two groups far apart, as in the example in `docs/spec/rendering.md`; two cells exactly at the "near" limit share a group and one step further do not; a group at the size limit is drawn and one cell over is listed; no alive cells. |
| Command | Each error exits with code 2 and prints nothing to standard output. |

## Plan

Each step writes its tests first, then the code that passes them. A stage ends with all
checks passing.

**Stage 0: finish starting the project**

- [x] Create the Python project: `pyproject.toml`, the `src/convey` package, `tests/`.
- [x] Set up the checks, the hooks and the CI workflow.
- [x] Add the community files that were chosen.
- [x] See the `check` job pass once on GitHub.
- [x] Delete the start instructions.

**Stage 1: the rules**

- [ ] `life.py`: `step`, with the rule tests.
- [ ] The edge and corner tests for `step`.
- [ ] `run`, with the glider test over several generations.

**Stage 2: the command with list output**

- [ ] `cell_text.py`: reading cells, with the input tests.
- [ ] `cell_text.py`: writing the list, with the list output test.
- [ ] `cli.py`: arguments, file and standard input, the error cases.
- [ ] The sample test, run through the command.

**Stage 3: rendering**

- [ ] `render.py`: splitting cells into groups, with the grouping tests.
- [ ] `render.py`: drawing a group and its header line, and the too-large case.
- [ ] `--render` in `cli.py`, with the example in `docs/spec/rendering.md` as a test.

**Stage 4: finish**

- [ ] Complete `README.md` with how to install and run the program.
- [ ] Run the command by hand on the sample input in both output forms and compare with
      the spec.

## Answers to the start questions

Given on 2026-12-08, for the steps that finished starting the project.

- The repo is public, under the MIT license, at `abhydesai/convey`.
- Checks: the Python half of the defaults in `docs/agents/CHECKS.md`, run through
  `npm run check`.
- Community files: all five, which are the code of conduct, the contributing guide, the
  security policy, the issue forms and the pull request template. A pull request has at
  most 700 changed lines.
- The project is not released in versions, holds no keys, calls no paid services and
  runs on the user's machine only.

## Open questions

None.

## Notes for the next session

Stage 0 is done. Start at stage 1. After the stage 0 pull request merges, turn on
private vulnerability reporting, which `SECURITY.md` and the issue forms send
reporters to, and tell the user to check the repo's "Community standards" page and
to watch the repo with "All activity" to hear of a new security report.
