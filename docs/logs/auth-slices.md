# Auth slices: retro log

One entry per slice of `docs/tasks/auth.md`. Causes come from the table in its Retro section.

## Slice 0: error format (2026-12-27, PR #8)

- Model: Opus 5.6 for the spec changes and the implementation. Minutes and tokens: unknown.
- Runs until green: the first type-check failed on the web mock helper's type; the first full package check after that fix passed.
- This slice says nothing about Sonnet: the maintainer asked for the implementation in the same session.

| What happened | Evidence | Cause | Smallest fix |
|---|---|---|---|
| The first draft of the tests let the contract accept any code | `code: z.string()` would have passed; AC-ERRORS-08 added before the lock | The locked tests did not notice | "Loosen the contract type" on the list of breaks |
| The planned paths missed `mockEndpoint.ts`, then its callers | type errors in `engagementHandlers.ts` and `timelineHandlers.ts` | The spec left it open or was wrong | Search for users of a changed contract type before the lock |
| Implementation started before the lock | the lock was set after all other checks were green | The rule exists, but the agent did not follow it | Done: the lock ends the spec discussion (`docs/specs/README.md`) |
| The maintainer had to ask why the agent handed the work back | "you cannot do this on your own then prepare pr?" | The spec left it open or was wrong | Done: agents go from the lock to an open PR alone |
| The agent missed two accepted advisors entries on error codes | they are in `i18n`, it searched only `api-design` | The rule exists, but the agent did not find or follow it | Search every advisors index, not one module |
| The hook against skipping checks blocked harmless commands three times | it matches text, such as the lock command inside a doc edit | The tool or permission blocked it | Match the command being run, not any text in it |
| Two agents did not find the web error rules from 2026-12-17 and planned new ones | they were only in `docs/tasks/building-blocks-generator.md`, which `implement-spec` says not to read | The rule exists, but the agent did not find or follow it | Done: D-016, one home per rule |
| The `hono-api` skill still taught the old error body after the merge | `SKILL.md` and `references/cookies-jwt.md` on `main` at PR #8 | The locked tests did not notice | Search skills too when a rule changes; type-check their examples (not built) |

- Breaks the locked tests missed: none of 8.
- Found on the way: most write actions fail silently, `docs/findings/2026-12-27-error-handling-is-not-a-pillar.md`.
- What the maintainer now understands, and does not yet: not recorded. The "explain one request back" step was skipped.

## Slice 1: server sessions, api only (2026-12-27)

- Models: Opus 5.6 for the spec, tests and documents (about 275,000 tokens, 11 minutes). Sonnet for the implementation (about 116,000 tokens, 10 minutes), fresh context, no help.
- Runs until green: `pnpm check` passed on Sonnet's first run. Locked tests unchanged, no path outside the allowed list.
- Also checked: register, login, `/me`, logout and a copied cookie over real HTTP against the test Postgres.

| What happened | Evidence | Cause | Smallest fix |
|---|---|---|---|
| CodeRabbit found six valid problems after the PR was open: three in the `hono-api` recipes, a rule that forbade what login and logout do, a last use that could move back, and restored backups that revive ended logins | PR #10 | The locked tests did not notice | Compare recipes with the shipped code before the PR; type-check them (not built) |
| Too many hand-offs: the maintainer had to paste commands for the lock, the push and `.env` | "this process is painfull we need retro after" | The spec left it open or was wrong: the workflow itself asked for them | Done: D-022, one "ok" to the behaviour, then the agent finishes. Agents still never read `.env` files |
| The push was blocked. Corrected 2026-12-27: this entry first read as if this repo forbade it | `~/Projects/advisors/.claude/settings.local.json` denies `git push`; no setting here does | The tool or permission blocked it | None here: start slices from this repo, not from advisors |
| The maintainer did not understand why they had to lock | "ehh why i need this ? i dont understand" | The spec left it open or was wrong | Done: D-022, ask about the behaviour in plain lines, never for a lock |
| The root `pnpm test:db` hung twice for Sonnet at `db-test Pulling`, then worked for the strong model | Sonnet ran both halves by hand with `--pull never` | The tool or permission blocked it | None yet. Cause unknown; look again if it returns |
| An in-memory adapter cannot check that the account exists, but the rule asked for every constraint | Sonnet's report | The spec left it open or was wrong | Done: `docs/architecture/api/repository.md` names the exception |
| The first run of the breaks was invalid: all copies failed, also the unbroken one | the copy left out every `dist` folder, including the test runner's | The tool or permission blocked it | Always run an unbroken copy next to the breaks |

- Breaks the locked tests missed: none of 7. Recording every use is caught by unit tests.
- Copies of the old rule that were missed: none known in documents, skills or code. `check-removed-words` lists the words, and it kept `README.md` and 11 code and config files red until Sonnet changed them. It cannot see a sentence without those words: two "Not built yet" notes and two lines in `docs/tasks/docker.md` were found by a manual search. It also skips `.env*` files, which only the maintainer can clean.
- What the maintainer now understands, and does not yet: to fill in after they explain one request back.

## Slice 0b: web error rules (2026-12-27)

- Models: Opus 5.6 for the spec, tests, review and documents (tokens unknown). Sonnet for the code, fresh context: one run of about 6 minutes and 147,000 tokens, then two short rounds after the review.
- Hand-offs to the maintainer: one, the "ok" to six plain lines (D-022).
- Runs until green: the second `pnpm check`. The first could not start seven browser files.

| What happened | Evidence | Cause | Smallest fix |
|---|---|---|---|
| A timeline that answers 404 lost its "Try again" | Sonnet listed it as a choice, the review compared it with the plain lines | The locked tests did not notice: they covered 400, 500 and no connection | Done: own test. For lists of failures, test each status the rule treats differently |
| The locked test for older posts did not catch the endless requests it was written for | the break stayed green: the message pushes the scroll trigger out of view | The locked tests did not notice | Done: own test that scrolls again, 29 requests instead of 1 with the break. Try the breaks on a sketch before the lock when a test is about "does not happen" |
| No test covered that a signed-out visitor sees no message | the break stayed green | The locked tests did not notice | Done: own test |
| The first check failed with "failed to find the runner" | seven files, green on the second run | Unknown. Two runs from an empty cache were green, so probably an old cache on this machine | None. Delete `web/node_modules/.vite` once if it appears after pulling |
| The mock recipes still showed the error helper without a code | `web-browser-tests/references/msw.md`, wrong since PR #8 | The rule exists, but the agent did not find or follow it | Fixed. Type-checking the recipes is still not built |
| A post that was open and then deleted stayed on screen with "could not refresh" | CodeRabbit on PR #13 | The spec left it open or was wrong: line 4 and line 5 of the behaviour meet in this case | Done: own tests. When two lines of the behaviour can both apply, name the case in the spec |
| The new lint rule missed `catch (err)` | CodeRabbit on PR #13 | The spec left it open or was wrong | Done: catch bindings of any name |

- Breaks the locked tests missed: 2 of 16.
- `pnpm gen` and the failure path: proposed no for now. The path is one line with `errorMessageKey`, and where it goes depends on the screen.
- What the maintainer now understands, and does not yet: not recorded.

## Slice 2: register (2026-12-28)

- Models: Opus 5.6 for the spec, locked tests, review and documents (tokens unknown). Sonnet for the code, fresh context: one run of about 4 minutes, then a short round of 1 minute after the review.
- Hand-offs to the maintainer: one, the "ok" to five plain lines.
- Runs until green: Sonnet's first `pnpm check` was red only because of the format of a locked test. The second was green.

| What happened | Evidence | Cause | Smallest fix |
|---|---|---|---|
| Sonnet had to stop, because a locked test was not formatted | `format:check` of the web, which no hook runs before the lock commit | The rule exists, but the agent did not find or follow it: the lead agent ran lint and types, not the format | Run `pnpm --filter web format:check` before `pnpm spec:lock`. Better: `spec:lock` refuses an unformatted test (not built) |
| The first red run of the web tests took over two minutes and moved to the background | 12 failing tests of about 15 s each. A matcher that never matches waits for the whole test limit, not for the 5 s of `expect.poll` in `web/vitest.config.ts`, and every test runs in Chromium and then in WebKit | The rule exists, but the agent did not find or follow it: the `web-browser-tests` skill explains both, and the lead agent wrote the tests without loading it | Load the skill before writing locked browser tests (not checked). Done: the skill has a command for a red run. One failing test: 5.5 s instead of 34 s |
| The locked tests needed two more lint rounds before the lock | `expect-expect` refused tests that assert only through a helper. The api accepts helpers named `expect*`, the web does not, so the same style passed in one package and failed in the other | The rule exists, but the agent did not find or follow it | Give the web the api's `assertFunctionNames` (not built) |
| The first lock commands all failed, after the slow run | `pnpm -s` does not exist in this pnpm, and the command came last in one long chain | The tool or permission blocked it | Run lint, format and lock on their own, not behind a slow test run |
| The seed renamed accounts that exist, although a username never changes | Sonnet asked, the spec line could be read both ways | The spec left it open or was wrong | Done: the spec says what happens to a row that exists |
| "Returns 409 when the email exists" passed because of the username | review of `register.spec.ts` | The locked tests did not notice: it was the implementer's own test, and the locked one was right | Done: asserts the code, not only the status |
| Nothing failed when the web stopped asking who is logged in after registering | the break stayed green: a signed-out visitor is asked about again anyway | The rule exists, but the agent did not find or follow it: the same skill warns that a page change hides a missing `invalidateQueries` | Done: own test that starts with another account logged in |

- Breaks the locked tests missed: 1 of 15 in the api and the web. Four more breaks in the SQL and the migration are caught by `pnpm test:db`.
- What the maintainer now understands, and does not yet: not recorded.

## Slice 3: signed-in web (2026-12-31)

- Models: Opus 5.6 for the spec, locked tests, review and documents (tokens unknown). Sonnet for the code, fresh context: one run of about 4 minutes and 127,000 tokens, then a short round after the review.
- Hand-offs to the maintainer: one, the "ok" to five plain lines.
- Runs until green: not recorded. `pnpm check` was green when Sonnet reported, and again when the strong model ran it.

| What happened | Evidence | Cause | Smallest fix |
|---|---|---|---|
| The first lock attempt had a lint error: a test that asserts only through a helper | `expect-expect` in the web, the same as in slice 2 | The rule exists, but the agent did not find or follow it | Give the web the api's `assertFunctionNames` (still not built, second time) |
| Sonnet rewrote an own test so that its name promised more than it checked | "shows the new account" asserted only the location | The model failed with a clear spec and rule | Done: deleted, AC-SIGNEDIN-13 covers it |
| Sonnet put own tests into `__tests__/` | `docs/architecture/testing.md`, rule 3 | The rule exists, but the agent did not find or follow it | Moved by hand. A check for the place of own tests is not built |
| A like still running at logout can write into the emptied cache | Sonnet's report, no test | The spec left it open or was wrong: it stops queries, and a like is a mutation | Moved to the like spec (`docs/tasks/auth.md`, "Later") |
| `pnpm smoke` did not run locally | Docker was not running | The tool or permission blocked it | None, CI runs it |

- Breaks the locked tests missed: 2 of 17. The redirect without `replace` (Back leads into the redirect again) and a logout button that stays enabled. Both have an own test now.
- Most common causes over the slices: "The spec left it open or was wrong" and "The rule exists, but the agent did not find or follow it". The second one repeats with the same lint rule, so that check is the first to fix.
- What the maintainer now understands, and does not yet: not recorded.
