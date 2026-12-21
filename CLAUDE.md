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
