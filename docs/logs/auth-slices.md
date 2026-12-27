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
