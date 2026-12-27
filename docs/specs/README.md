# Specs

One file per feature: `docs/specs/<feature>.md`. Workflow from gym `docs/tasks/P1-spec-first-workflow.md`.

1. Claude writes the spec. Open questions that affect a criterion block it.
2. In the same discussion, Claude turns each criterion into an acceptance test, updates locked tests of other specs that the change breaks (with the maintainer's approval), and lists every path the implementer needs.
3. The discussion ends with the lock: the maintainer reads the acceptance tests and runs `pnpm spec:lock <name>` for every spec it changed. No implementation starts before that. Agents never lock a spec or edit `locks.json`. Acceptance tests are then locked: the implementer never edits, skips or deletes them.
4. The implementer (the `implement-spec` skill) works without the maintainer: it writes code and its own tests below the seam until `pnpm check` is green. An agent then opens the PR. They go back to the maintainer earlier only when `implement-spec` says to stop.

## Template

```md
# <Feature>

Status: draft | locked | done

## Problem
## Solution
## Seam
The single entry point the acceptance tests go through (an HTTP route via `app.request`, or a page in a browser test).
## Commands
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

`scripts/check-mock-first.mjs` (in `pnpm check`) fails when an endpoint marked `mockFirst` in `contract/src/endpoints.ts` is not named in the `Mock-first:` line of a `locked` or `done` spec. Endpoints from before this rule are listed in `docs/specs/mock-first-known.json`; the list only shrinks, and the check fails on an entry that is no longer needed.

Why short and checked (ai-guru `sdd/research/R74-spec-first-for-mock-first-ui.md`): process rules written only in markdown are the rules agents follow least, and tests written from the AC sentences are what gives correct code.
