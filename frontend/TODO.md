# TODO

## Forbid comments in source files

`CLAUDE.md` sets the comment policy for Claude Code. Enforcing it for every contributor still needs a lint step:

Not supported by oxlint today — it has a fixed, built-in (Rust) rule set with no plugin API for custom rules, and there's no "no comments" rule in its defaults. Two ways to actually get this:

1. Add ESLint alongside/instead of oxlint and write a small custom rule that reports every comment node (`context.sourceCode.getAllComments()`), configured as an error.
2. A standalone script (e.g. using the TypeScript compiler API to pull comment ranges) run as a `lint`/pre-commit/CI step that fails the build if any file has comments.

Before implementing: decide on carve-outs — license headers, `// eslint-disable` / `// @ts-expect-error` directives, and JSDoc (`/** */`) all read as comments to a parser, so the rule needs an explicit allowlist or those will break too.
