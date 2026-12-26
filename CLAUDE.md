# Code comments

Default to no comments. Names, types and structure should explain the code.

Only write a comment when leaving it out would likely cause a bug or a
security mistake in a future change:

- a non-obvious invariant (lock order, which goroutine owns a field, an
  ordering requirement between calls)
- a security or trust assumption (e.g. which headers are trusted and why)
- a constraint a reasonable-looking "simplification" would silently break

Keep such comments to one or two lines and explain why, not what.

Never write:

- doc comments that restate a function, type or field name
- section or banner comments
- commented-out code
- TODO comments (track work in `TODO.md` or the issue tracker instead)
- comments narrating a change ("fixed X", "now uses Y"); that belongs in the
  commit message

Tool directives are fine (e.g. `/// <reference types=... />`, `//go:build`,
lint-disable directives).

When editing existing code, remove comments that violate these rules in the
lines you touch.

# Formatting

Format every frontend file you change with Prettier (`prettier --write <files>`
from `frontend/`, config in `frontend/.prettierrc.json`).

# Validating a change

Run `./check.sh` from the repo root before reporting work as done. It runs
gofmt, go vet and the Go tests, then Prettier, oxlint, Vitest and the
TypeScript build. CI additionally runs staticcheck, deadcode, knip and the
race detector.

Run `npm run e2e` in `frontend/` after UI changes: it builds the binary and
plays a smoke game in Chromium, Firefox and WebKit (desktop and phone). Run
`npx playwright install` once first.

The backend simulation tests (`TestSimulation`) play whole games from fixed
seeds as part of `./check.sh`. After changing game rules, game flow or the
bots, also run the soak before calling the work done, and include its result
in the PR (CI runs 500 games):

    cd backend && CGO_ENABLED=0 go test ./internal/application -run TestSimulation -sim.games=1000

A failure prints the seed and a replay command.

For UI changes, also look at the affected Ladle stories (`npm run ladle` in
`frontend/`) at phone width (360px) as well as desktop. Stories render
outside `#root`, so layout that depends on the app shell must also be
checked in the running app (`./run.sh`).

# Replies

Keep replies, PR descriptions and issue comments short: state the result and
the evidence, without restating the request or narrating steps.

# Evidence

Never call work done without evidence. Every PR description includes the
commands that ran (at least `./check.sh`) and whether they passed. For a
visible UI change, also include a screenshot when one can be taken, or say
that none could be.

# Pull requests

Each PR is one small, independently reviewable change, ideally under ~200
changed lines. Split larger work into a sequence of PRs, each of which leaves
`main` working on its own.

# Branches and worktrees

The user checks out feature branches to try them while agents keep working,
so never check out a feature branch itself. Work in your own git worktree on
a local branch named `<branch>-work`, created from the remote branch, and
push with `git push origin <branch>-work:<branch>`. When the work is pushed,
remove the worktree and the `-work` branch.

# Supervising larger tasks

When a task needs more than one PR (for example a GitHub issue asking for a
feature), act as the supervisor:

1. Break the work into small tasks, one PR each, and post the plan as a short
   checklist on the issue.
2. Hand each task to the `implementer` subagent with its scope, branch name
   and acceptance criteria. Run tasks that depend on each other in order.
3. Review each result against the plan, then open its PR with
   `gh pr create`, linking the issue.
