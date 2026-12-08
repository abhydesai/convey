# Contributing to convey

convey is maintained by one person in their own time. Issues and pull requests are
welcome, and an answer may take a while.

## Issues

- A bug or a proposal: use a form at
  https://github.com/abhydesai/convey/issues/new/choose.
- A security problem: do not open an issue. Follow [SECURITY.md](SECURITY.md).

## Pull requests

- For more than a small fix, open an issue first, so the work is agreed before it is
  done. `docs/DECISIONS.md` lists what was already decided, for and against.
- One piece of work per pull request.
- At most about 700 changed lines. Split a larger change.
- Follow "Before a change" and "During a change" in [AGENTS.md](AGENTS.md): what to read
  before a change and what to update with it. The file is written for coding agents,
  and these two sections hold for people too.
- Set up with `uv sync`, `npm install`, `npx playwright install chromium` and
  `uv run lefthook install`, which adds the pre-commit hook. It needs Node 24, or 26
  or later, and gitleaks.
- Run `npm run check` and fix what it finds, without weakening a rule. The other
  steps under "Before the merge" in `AGENTS.md` are the maintainer's.
- Before the merge the maintainer reviews the change with `ai-code-review`, as
  [docs/agents/REVIEW.md](docs/agents/REVIEW.md) describes, and may ask for fixes. The
  review calls paid model APIs. You are not asked to run it.

## License

What you contribute is under the project's [LICENSE](LICENSE).

## Conduct

The [code of conduct](CODE_OF_CONDUCT.md) applies in this repo's issues and pull
requests.
