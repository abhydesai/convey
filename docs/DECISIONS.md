# Decisions

A dated log of decisions about this repo: what was chosen, and what was turned down or not
built.

## Keeping this log

- Add an entry when the user decides for or against something that someone might later
  question or redo, for example a feature that was considered and not built. Leave out
  routine implementation detail.
- Add new entries at the end. Don't edit old entries. To reverse a decision, add a new
  entry that names the one it replaces.
- Before proposing a new approach or feature, search this file for an earlier decision on
  it.
- When this file gets long, move the older entries to `docs/decisions/` and link to them
  from here.

## Entry format

```markdown
### YYYY-MM-DD: the decision in one sentence

- Why: the reason, in a sentence or two.
- Rejected or not built: what was turned down, and why.
```

## Log

### 2026-12-08: The program runs a given number of generations and prints the alive cells of the last one

- Why: it matches the input form of the original task, and its output can be checked by
  eye and by tests.
- Rejected or not built: Life 1.06 files as input and output, printing every
  generation, and a library with no command.

### 2026-12-08: Cells outside the signed 64-bit range are always dead

- Why: the task defines the world as a 64-bit coordinate space, and this keeps every
  output valid as input.
- Rejected or not built: a world that wraps around, a world with no edge, and stopping
  with an error when a birth would fall outside the range.

### 2026-12-08: Generations are computed one at a time from the set of alive cells

- Why: the task is about the size of the coordinates, not about long runs, and the
  short version can be read against the rules.
- Rejected or not built: Hashlife, and an interface for a second, faster engine.

### 2026-12-08: `--render` prints one text picture per group of nearby cells, each at most 100 by 100

- Why: the user asked for a way to see the grid when it is small enough. Alive cells
  can sit trillions of cells apart, so one picture cannot hold them all.
- Rejected or not built: one picture only when everything fits, a window the user
  points at, and a picture of every generation.

### 2026-12-08: The repo is public under the MIT license, and every change goes through a reviewed pull request

- Why: the user's choice when the project started. `ai-code-review` reviews each pull
  request, and a pull request has at most 700 changed lines.
- Rejected or not built: releases in versions, so there is no `CHANGELOG.md`.

### 2026-12-08: The repo has all five community files

- Why: the user's choice when the project started. The code of conduct, the contributing
  guide, the security policy, the issue forms and the pull request template came from
  agent-repo-template version 2026-12-06.1.
- Rejected or not built: none was declined.

### 2026-12-08: The convey command holds no keys and calls no paid services

- Why: the user's answer when the project started. The command runs on the user's
  machine with the standard library only.
- Rejected or not built: none. The review of each pull request calls paid model APIs,
  as `CONTRIBUTING.md` says; that is the maintainer's tool, not part of the command.

### 2026-12-08: convey gets a web page, served by a second command, on a grid of limited size

- Why: the user wants to draw starting cells and watch the generations play. The page's
  grid has a width and a height set separately, each from 10 to 500 cells, and cells
  outside it are always dead. This reverses two lines of what the first version left
  out: drawing in a window, and rendering every generation as an animation.
- Rejected or not built: a heat map, random starting cells, stepping backwards, moving
  cells already placed, zooming and panning, a grid that wraps around, and putting the
  page on the internet.

### 2026-12-08: On the page, a pattern or a file that does not fit the grid is refused, and a resize clips

- Why: a pattern with cells cut off is a different pattern, and so is a file loaded in
  part. A resize that was refused would block the user after a run has spread.
- Rejected or not built: clipping all three, and refusing all three.

### 2026-12-08: On the page, Step and Go both stop at generation N

- Why: N then means the last generation of the run, and the counter never reads past
  it.
- Rejected or not built: a Step that goes past N.

### 2026-12-08: On the page, the grid can be edited at any generation, and the edit makes a new start

- Why: pausing a run, changing a cell and watching the result is what the page is for.
- Rejected or not built: editing only at generation 0.

### 2026-12-08: The page says when a pattern reaches the edge of its grid

- Why: from that generation on, the command, whose grid is far larger, gives a
  different result for the same starting cells.
- Rejected or not built: cutting the pattern off without comment.

### 2026-12-08: The page's palette holds six patterns

- Why: block, blinker, glider, R-pentomino, diehard and the Gosper glider gun give one
  pattern for each kind of behaviour.
- Rejected or not built: a larger set with the toad, beacon, pulsar and lightweight
  spaceship.


### 2026-12-08: On the page, an N below the generation shown is refused with a message

- Why: the counter then never reads past N, as Step and Go stopping at N wants, and it
  matches how a value outside the limits is refused.
- Rejected or not built: accepting the lower N and ending the run there.

### 2026-12-08: The write-cells request checks only that each cell is a pair of whole numbers

- Why: the request carries no grid size, so a cell outside the grid cannot be checked,
  and the page only saves cells already on its grid. A cell outside the 64-bit range is
  still refused.
- Rejected or not built: sending the grid's size with the request to check against it.

### 2026-12-08: On the page, a picked pattern is placed once, then unpicked

- Why: one placement per pick avoids an extra copy from a stray click. A pattern that
  does not fit stays picked, so another cell can be tried. Escape or a second click on
  the pattern unpicks it.
- Rejected or not built: a pick that stays until it is unpicked.

### 2026-12-08: On the page, Open file reads the file into the text box and loads it at once

- Why: it saves a click, and the text stays in the box to edit and load again.
- Rejected or not built: an Open file that only fills the box, leaving Load to the user.

### 2026-12-08: The page has a bar on top and a rail on the left, and is no wider than its content

- Why: the first layout put every control in one column beside the grid. The column
  was taller than the window, so the size inputs and the cells text were out of sight,
  and a band beside the grid stayed empty. The user asked for a better layout, for the
  buttons to sit over the grid, and for the page's width to be limited.
- Rejected or not built: a page that opens with a pattern on the grid. An empty grid
  shows a line on how to start instead.

### 2026-12-08: A run stops when no cell is left alive, and the grid opens at 50 by 50

- Why: the user's choices. Once no cell is alive every later generation is empty, so
  running on to N shows nothing. This changes the entry of the same day "On the page,
  Step and Go both stop at generation N": N is still the last generation a run can
  reach, and a run can now end before it. Each pattern in the palette also carries a
  note on what it does, since a pattern that never changes looked like a page that did
  not work.
- Rejected or not built: a grid that opens at 100 by 100, as the first version did.

### 2026-12-08: The palette gets a seventh pattern, a row of 6 cells

- Why: the user asked for another pattern that dies. A row of 6 is gone at generation
  12, soon enough to watch, where Diehard takes until generation 130. This adds to the
  entry of the same day on the palette's six patterns.
- Rejected or not built: rows of 14 and 15 cells, which also die, later.

### 2026-12-08: The page is built for a laptop or desktop window, not for every window size

- Why: the user's choice. The page does not need to support every screen size.
- Rejected or not built: a layout for every window size.

### 2026-12-08: convey is renamed conway

- Why: the user's choice. "convey" next to "Conway's Game of Life" reads as a
  misspelling. The package is `conway`, the commands are `conway` and `conway-web`, and
  the repo is `abhydesai/conway`. The entries above keep the old name.
- Rejected or not built: keeping the name convey.

### 2026-12-09: The cells text box shows the grid's cells, and each save is one step

- Why: the user left the design to the agent. The box was empty until "Save" was
  pressed, and saving a file took "Save" and then "Download". The box now follows the
  grid, "Apply to grid" replaces "Load", "Save file" saves the cells on the grid, and
  "Save starting cells" saves generation 0's. "Open file" still puts the file's cells on
  the grid, as decided on 2026-12-08.
- Rejected or not built: the "Load", "Save" and "Download" buttons.
