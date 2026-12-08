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
