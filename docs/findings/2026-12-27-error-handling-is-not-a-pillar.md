# Error handling was never set up as a standard

- Date: 2026-12-27
- For: analysis in `~/Projects/advisors`
- Found during: `docs/tasks/auth.md`, slice 0
- Code read on: branch `error-codes` (PR #8), web part unchanged by it except the mock helper

> **Correction, 2026-12-27:** this finding says the web has no error standard. It had one, accepted by the maintainer on 2026-12-17, but only in a task file. Only its `onError` ban was built. The rules are now in `docs/architecture/web/errors.md`. The evidence table below is still correct. The first cause under "Why it was missed" should read: the rule had a home where nobody looks.

## Maintainer's position

Error handling should be one of the pillars of a frontend. It has to be there from the start, not decided in a feature spec.

## Finding

The web has no shared way to represent, translate or show an error. Each feature made its own choice, and most write actions made none. The api got a stable error code only on 2026-12-27, through a spec for one feature.

The knowledge was not missing. Advisors had it, two audits reported it, and nothing turned it into a rule in this repo.

## Evidence: every feature does it differently

| Place | On failure | Problem |
|---|---|---|
| `web/src/core/auth/services/authService.ts` | throws `new Error("Failed to …: " + statusText)` | status and code are lost |
| `web/src/api/apiFetch.ts`, used by the other features | throws `FetchError` with the status | second error type next to the first |
| `web/src/core/auth/useAuth.ts:13` | compares `error.message === 'Unauthorized'` | logic depends on a sentence |
| `web/src/core/auth/hooks/useLogin.ts` | maps the message to `invalidCredentials` or `generic` | the only typed error kind in the web, and only for login |
| `web/src/core/auth/hooks/useRegister.ts` | `console.error`; `RegisterForm` never reads `isError` | the user sees nothing |
| `web/src/composer/components/CreatePostForm.tsx` | reads only `mutate` and `isPending` | the user sees nothing |
| `web/src/engagement/components/LikeButton.tsx` | ignores the mutation error | the user sees nothing |
| `web/src/timeline/timeline-list/TimeLineList.tsx:24` | shows `error.message`, the translation only as a fallback | technical English text on screen |
| `web/src/timeline/pages/PostDetailPage.tsx` | shows a translation and `error.message` | same |

Three of the four write actions fail silently: register, publish and like. That breaks FR-28 ("the user sees a message and loses nothing they typed").

`shouldRetry` in `web/src/api/queryClient.ts` skips retries for 4xx only when the error is a `FetchError`. A query that uses `authService` loses that rule. `me` hides it with `retry: false`; `userQueries.current` does not. This follows from reading the code, it was not run.

The api side is in better shape: `docs/architecture/api/result.md` and `route.md` define expected and unexpected failures. `docs/architecture/` has no web counterpart.

## Evidence: it was already known

| Source | What it said |
|---|---|
| advisors `i18n/stable-error-code` (accepted) | every api error carries a stable code; clients never branch on the message |
| advisors `i18n/one-owner-for-error-text` (accepted) | the api sends a code and values, the client owns the text, with a generic fallback |
| advisors `error-handling/tkdodo-server-errors-to-boundary-4xx-local` (admitted) | 5xx to the error boundary, 4xx handled locally |
| advisors `error-handling/tkdodo-report-once-from-global-handler` (admitted) | report failed requests from one global place |
| advisors `research/tddwitter-audit-2026-11-04.md`, finding 18 | no stable code, no JSON 404. Severity: low |
| advisors `tasks/audit-tddwitter.md`, `fe-architecture-error-handling` | services throw strings, so the UI cannot tell 404 from 500 |

## Why it was missed (interpretation)

1. **No home in the repo.** Web rules cover types, tests, styling and generators. None covers errors, so nobody had a rule to follow or break.
2. **No check.** `pnpm check` stays green when a mutation ignores its error.
3. **Rated by risk, not by reach.** The audit marked it "low". It is low as a security risk, but it touches every feature.
4. **Specs were the only way in.** Work starts from a feature, so a concern that spans all features waits until one of them needs it.
5. **Hard to find.** The two entries that answer the question directly are in `i18n`. The task pointed to `api-design`, and the agent (Opus) searched only there. It presented the admitted `api-design` entries and missed the accepted `i18n` ones until this file was written.

## Open conflict

The api sends `{ error: { code, en } }`. `one-owner-for-error-text` says the client owns the text and warns against showing the api's English text. The two fit only if `en` is a message for developers and the web never shows it. No rule says so today.

## Questions for advisors

1. Which concerns must a frontend settle before its first feature? Candidates: errors, types from the api, data fetching, translations, accessibility, tests.
2. What is the smallest web error standard? A starting point to challenge:
   - one error type from one fetch wrapper, with `code` and `status`;
   - one map from code to translated text, with a generic fallback;
   - one rule for where an error appears: field, form, toast or error boundary;
   - every write action shows its failure and keeps what the user typed.
3. Which parts can a check enforce? For example: no `fetch` outside the wrapper, no `error.message` in components, no mutation without a visible failure.
4. Should `pnpm gen` create the failure path and its test with every mutation?
5. Should an audit rate a finding by how many features it touches, not only by risk?
6. Should `error-handling` and `api-design` link to the `i18n` entries on error codes?
7. How does an accepted entry become a rule in a project, and who notices when it does not?
