# Specs

One file per feature: `docs/specs/<feature>.md`.

## Workflow

The maintainer says "ok" to the behaviour in plain words. Everything after that, until the PR is ready to merge, is the agent's work. Why: D-022.

1. The lead agent writes the spec as `draft`. Open questions that affect a criterion block it.
2. It tells the maintainer in a few plain lines what the user of the app will see, and waits for "ok". It asks for nothing else: no commands, no test review. Behaviour a user would notice that was not in those lines needs a new "ok".
3. It turns each criterion into an acceptance test, updates the locked tests of other specs that the change breaks, and runs `pnpm spec:lock <name>` for every spec it changed. It commits specs, tests and locks before any code. That commit has to type-check, so a test of a new page or route enters through `AppRoutes` or `createApp` and does not import a file that does not exist yet. If it still needs new wiring, the wiring goes first in its own PR, without new behaviour.
4. It starts the `implementer` agent with only the spec path, the locked test paths and the allowed paths. That agent writes the code and its own tests below the seam until `pnpm check` is green. It cannot change locked tests, locks, specs or checks. Nobody else edits this checkout while it runs.
5. The lead agent commits the code, pushes, opens the PR and waits for `Check`. It answers every review comment: a real problem goes back to the `implementer`, the rest gets a reason. The PR body quotes the plain lines and the "ok".
6. The maintainer merges.

If the agent gets stuck, it writes in the PR what is missing, why, and what it proposes. The pre-push hook refuses a red tree, so it pushes the last commit on which `pnpm check` is green, from a clean worktree. If there is none, the PR holds only the spec, back to `draft`. It does not hand over commands.

A locked test that turns out wrong after the code started does not change on that branch. Start a new branch from `main` with the corrected test and its lock first, then run the `implementer` again. If the correction changes the behaviour, it needs a new "ok": ask in the PR.

| Rule | Checked by |
|---|---|
| The `implementer` does not change locked tests, locks, specs or checks, and does not use git | `.claude/hooks/guard-implementer.sh`: refuses the edit, and puts locked tests and `locks.json` back when a script changed them. The changed versions are kept in `.git/implementer-rejected/` |
| Locked tests and `locks.json` change only before the first code commit of a branch, never in the same commit | `scripts/check-lock-order.mjs` in the CI job `check`. Code is `api/src`, `web/src` and migrations, without tests, mocks and i18n texts. It cannot see a rewritten history, and it runs the version in the PR: a PR that changes a check needs a look by the maintainer |
| A locked test matches its lock | `scripts/check-locks.mjs` in `pnpm check` |
| A test is formatted before it is locked, because afterwards a format fix breaks the lock. Web only: api has no oxfmt config | `pnpm spec:lock` refuses the test and writes nothing |
| The "ok" came before the lock, and a separate agent wrote the code | not checked |

## Template

```md
# <Feature>

Status: draft | locked | done

## Problem
## Solution
## Seam
The single entry point the acceptance tests go through (an HTTP route via `app.request`, or a page in a browser test).
## Commands
For each command: the user is offline, the answer arrives late, the user has left. What do they see?
### <Command>
Actor · Preconditions
- AC-<X>-01: Given … When … Then …
## Implementation decisions
Type shapes and status codes allowed. No file paths.
## Building blocks
Web only: the contract entries to add, then the exact `pnpm gen` commands. What they do not cover is written by hand.
## Out of scope
## Open questions
- [blocking] …
- [non-blocking] …
```

## Acceptance tests

- api: `api/src/<feature>/__tests__/<feature>.acceptance.spec.ts`
- web: `web/src/<feature>/__tests__/<feature>.acceptance.browser.spec.tsx`
- Group tests with `describe("<Command>")`, the exact `###` heading under `## Commands`.
- Every test name starts with its AC ID, then states the behaviour in domain words, present tense: `it("AC-LOGIN-02: a wrong password is refused and no session starts")`. No HTTP verb, path, status code or "returns": those stay in the spec's Then and in the assertions. When one AC has several tests, each name says how its case differs.
- `scripts/check-traceability.mjs` (in `pnpm check`) enforces this both ways: every AC of a `locked` or `done` spec has a locked test named after it, and every AC ID in an acceptance test exists in a spec. `draft` specs are exempt.
- No `.each` in acceptance tests: one named `it()` per case, so a reviewer reads each case and a failure names it. The same check enforces it, and the naming and `describe` rules above.

## Web-only features (mock-first)

A feature whose api does not exist yet (the web talks only to MSW) still starts with a spec, in the short form. Nothing is exempt.

- Keep: Status, Problem (one or two lines), Seam, Commands with AC lines, Building blocks, Out of scope, Open questions.
- Skip: Solution and Implementation decisions.
- Under Status, add `Mock-first: <endpoint>, <endpoint>` with the endpoints the MSW handlers fake.
- Acceptance tests: browser tests only, in `web/src/<feature>/__tests__/<feature>.acceptance.browser.spec.tsx`. They are locked and reviewed like any other acceptance test.

When api work for the feature starts, set Status back to `draft`, add the api ACs and api acceptance tests to the same spec, and remove the `Mock-first:` line when the api is real.

`scripts/check-mock-first.mjs` (in `pnpm check`) fails when an endpoint marked `mockFirst` in `contract/src/endpoints.ts` is not named in the `Mock-first:` line of a `locked` or `done` spec. Endpoints from before this rule are listed in `docs/specs/mock-first-known.json`; the list only shrinks: the check fails on an entry that `origin/main` does not have, and on one that is no longer needed. Without a readable `origin/main`, a local run only warns and CI fails.

Why short and checked (ai-guru `sdd/research/R74-spec-first-for-mock-first-ui.md`): process rules written only in markdown are the rules agents follow least, and tests written from the AC sentences are what gives correct code.
