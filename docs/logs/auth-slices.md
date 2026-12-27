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
