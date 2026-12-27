# Auth for the MVP

Status: slice 0 is merged (PR #8). Next: slice 1, then 0b, then 2. The maintainer chose this order on 2026-12-27; 0b must come before slice 2.

## Goals

1. Finish auth for the MVP, spec-first, while the maintainer learns the backend ideas behind it. Understanding comes before speed.
2. Learn what stops an agent from doing a slice alone. Every slice ends with a retro.

## How to work with the maintainer

- They are a frontend developer and have never built a production backend.
- No quiz. Explain each concept in a line or two, from a frontend problem they know, next to the tests that prove it.
- Recommend and say why. Ask them only what the app should do for its user.

## Decided

- Server sessions, not JWT with refresh tokens (D-015). Own code, no auth library.
- Cookie: HttpOnly, Secure, SameSite=Strict. Postgres stores only a hash of the session ID.
- Password reset is built last in the MVP (FR-30).

## Open, the maintainer decides

Ask each one when its slice starts, not all at once.

| # | Before | Question | Recommended |
|---|---|---|---|
| 1 | slice 0 | Decided 2026-12-27: the error format goes first. | - |
| 2 | slice 1 | Decided 2026-12-27: FR-34. | - |
| 3 | slice 2 | May registration tell a visitor that an email is taken (FR-22)? It shows who has an account. Hiding it needs email verification | Keep FR-22 for the MVP. Look at it again before strangers can register |
| 4 | slice 2 | Minimum password length: 12 today (FR-06), NIST asks for 15 when the password is the only factor | 15 |
| 5 | reset | Can a logged-in user change their password? Not in the requirements; OWASP ASVS level 1 expects it | Yes, built with password reset |

Most auth requirements are still "Assumed". The maintainer confirms those of a slice when they review its tests.

## Before slice 0

- `docs/requirements/` and D-015 are on `origin/main` since PR #7. Update local `main` and start from it, not from `review-leftovers`.
- Commit this file.
- One branch and one PR per slice.

## Every slice

Before step 1, the strong model reads `docs/architecture/README.md` and the pages for this slice, so it does not propose a rule that exists. Then it searches **every** `INDEX.md` in `~/Projects/advisors/` for the slice's questions, not only the module that sounds right, and lists the cards it uses. `accepted` cards win over `admitted` ones. Slice 0 named only `api-design/` and missed two accepted cards in `i18n/`.

| Step | Who | Output |
|---|---|---|
| 1. Concepts and open questions | strong model with the maintainer | the maintainer's decisions |
| 2. Spec and acceptance tests | strong model | `Status: draft` |
| 3. Review, then `pnpm spec:lock <name>`, at the end of the same discussion as step 2 | maintainer | locked tests, for every spec the slice changes. Agents never lock |
| 4. Implement, without the maintainer | **Sonnet, fresh context**, started by the strong model, `implement-spec` skill | green `pnpm check`, also `pnpm test:db` when SQL changes |
| 5. Break it on purpose, then open the PR, without the maintainer | strong model, on a scratch copy | which breaks the locked tests miss, and an open PR |
| 6. Explain one request back | maintainer | gaps in understanding, then the merge |
| 7. Retro | strong model writes, maintainer reads | one entry in `docs/logs/auth-slices.md` |

A slice that changes a rule or decision also follows `docs/architecture/README.md`, "When a decision is made or changed".

The prompt for step 4 holds only the spec path, the locked tests and the allowed paths. If Sonnet needs more than that, the need itself is a finding. Do not help it mid-run: let it stop and report.

## Slice 0: error format

Requirement: FR-28, api part. Bodies are only `{error:{en}}` today.

- Concept: why the web needs a stable code and not only a message.
- Every api error gets a stable code next to the message. The login spec and its tests change once, here.
- Read: `~/Projects/advisors/api-design/INDEX.md`, the rows on error formats.

Done when: every existing api error has a code, and the contract package describes it.

State, 2026-12-27: `docs/specs/errors.md` is locked with 11 acceptance tests, and the code is merged. Steps:

1. Done 2026-12-27: the maintainer reviewed the spec and the tests.
2. Done 2026-12-27, approved by the maintainer: the codes are in the expected error bodies in `docs/specs/login.md` and its api test (18 checks). Nothing else in that test changed.
3. Done 2026-12-27: the maintainer set the lock: `pnpm spec:lock errors` and `pnpm spec:lock login`.
4. Done 2026-12-27 by Opus in the same session, at the maintainer's request, and before the lock. For the retro: this slice says nothing about Sonnet, and the planned paths missed the callers of the web mock helper (`web/src/engagement/mocks/`, `web/src/timeline/mocks/`).
5. Break it on purpose: done 2026-12-27, the locked tests caught all 8 breaks. The retro is written. The maintainer did not explain a request back.

## Slice 0b: build the web error rules

After slice 1, before slice 2. Requirement: FR-28, web part.

The rules exist since 2026-12-17: `docs/architecture/web/errors.md`. Only the ban on `onError` was built, so register, publish and like fail silently. This slice builds the rest. It does not design a new standard.

Spec: `docs/specs/web-errors.md` (new).

Concept: why the web, not the api, owns the text a user reads.

Tasks:
1. Move `core/auth` to the shape in `docs/architecture/web/data-layer.md`: `apiFetch` instead of plain `fetch`. Then remove its exemptions in `web/.oxlintrc.json`.
2. Build rules 1 to 4 of `errors.md`, and update its "State" and "Checked by" columns.
3. Map each error code to a translated text, with a general text for an unknown code. Never show the api's `en` text. No component reads `error.message`. A type or lint rule checks both.
4. Fix two conflicts in the locked `docs/specs/errors.md`, with the maintainer's approval:
   - It says the web accepts an unknown code, but `errorBodySchema` refuses one (AC-ERRORS-08). The api needs the strict check, the web a tolerant one.
   - Its "Out of scope" says the web starts reading codes in slice 2. It is this slice.

Cards: `i18n/stable-error-code`, `i18n/one-owner-for-error-text` (both accepted), and the cards in D-018.

Ask the maintainer: where does a failed like show its message? It has no form. The heart changes only after the api answers, so it does not have to jump back.

Breaks to try: a mutation ignores its error; an unknown code shows an empty message; the form clears after a failure; a component shows `error.message`; a failed background refresh removes the posts already shown.

Out of scope: usernames, sessions, and `pnpm gen` creating the failure path. Decide the last one in the retro.

Done when: register, publish and like show a translated message on failure and keep the input, every row in `errors.md` is built, and no file in `core/auth` is exempt from the lint rules.

## Slice 1: sessions, api only

This is also the trial of D-016: does a changed decision leave no old copy behind?

Spec: `docs/specs/login.md`. Requirements: FR-07, FR-24, FR-25, FR-34.

Concepts:
- Session or JWT: a JWT is like a cached query the server cannot invalidate. A session reads the real value on each request.
- Why store a hash of the session ID and not the ID.
- What HttpOnly, Secure and SameSite each protect against.
- Time without use and a fixed maximum.

Spec changes: AC-LOGIN-01, 08, 09, 15, 16. Replace 10 to 14 (refresh) with session expiry and independent logins. The tests must also prove these, which the first plan left out:

| Rule | ASVS 5.0 |
|---|---|
| The database holds a hash, never the ID itself. The old suite would have passed with plain text | 7.2.3 |
| Logging in again gives a new ID, and the old one stops working | 7.2.4 |
| After logout the copied old cookie gets 401, not only a cleared cookie | 7.4.1 |
| 30 days without use and the fixed maximum each end the session | 7.3.1, 7.3.2 |
| A deleted account's sessions stop working | 7.4.2 |
| Login and logout refuse a body that is not JSON by `Content-Type` | 3.5.2 |
| Cookie attributes are checked exactly, also on logout | 3.3.1 to 3.3.4 |

Tasks:
1. Migration: add `sessions`, drop `refresh_tokens`.
2. Session repository and service: create, find, extend at most once a day, delete.
3. `requireAuth` and routes: one cookie, no refresh endpoint.
4. Remove JWT everywhere, in code and documents.
5. Add a check to `pnpm check` that fails when `jwt`, `refresh_token` or `access_token` appears outside history. History is `docs/decision-log.md`, `docs/logs/`, `docs/findings/` and old migrations. It names the file and line. The strong model writes it before the lock and shows that it fails today.

This is the first slice Sonnet implements. Slice 0 was implemented by Opus.

Task 4 reaches outside `api/src/auth/`, and `implement-spec` forbids that unless the prompt lists the paths. List them: `api/src/index.ts`, `api/src/app.ts` (the auth routes are mounted at the refresh cookie path), `api/src/infra/env.ts`, `docker-compose.yml`, `contract/src/endpoints.ts`. The strong model does these before step 4: AC-CONTRACT-05 in `docs/specs/api-contract.md` and its test, `GOAL.md` line 11, `arch/adr/jwt.md`, `arch/diagrams/auth-flow.md`, and the JWT and refresh pages of the `hono-api` skill. Old pages would lead Sonnet back to JWT.

This list is not complete. Search the whole repo for `jwt`, `refresh` and `access_token` before the lock. Known to be missing above:
- `api/src/errors/__tests__/errors.acceptance.spec.ts` (locked) and `api/src/contract/__tests__/contract.acceptance.spec.ts`: their setup uses the refresh token repository and the JWT secret. Change only the setup, not what they check.
- `api/src/common/test-utils/testDb.ts` truncates `refresh_tokens`.
- `README.md`, `docs/architecture/api/building-blocks.md`, `docs/tasks/onboarding.md`.

Breaks to try in step 5: skip the 30-day limit; let one logout end all sessions of the account; store the ID in plain text; logout only clears the cookie; ignore the fixed maximum; keep the old session at login; skip the account lookup.

Done when: logout ends the session at once, other devices stay logged in, all seven breaks turn a locked test red, and the check from task 5 is green.

## Slice 2: register

Spec: `docs/specs/register.md` (new). Requirements: FR-01 to FR-06, FR-21 to FR-23, FR-28 for this form.

Concept: why the database, not an "is it free?" check, must guarantee a unique username when two people take it at the same moment.

Tasks:
1. Spec and tests, plus a small `login.md` update: accounts now need a username. The maintainer locks both.
2. Migration: username; username and email unique regardless of case.
3. Api: username rules, separate codes for "username taken" and "email taken", session started on success.
4. Web form: send the username, the agreed minimum password length, show errors, keep what was typed.

Breaks to try: check first and insert later without the database rule; report every conflict as "email taken"; compare usernames with case.

Done when: registering logs the user in, and a taken username or email shows its own message.

## Slice 3: signed-in web

Spec: `docs/specs/signed-in.md` (new). Requirements: FR-26, FR-27, web part of FR-25, hiding the reset button from FR-30.

Concepts:
- The server decides who is logged in; the web only shows it.
- Why logout must also clear cached user data.
- Hiding a button is not protection: the api must check too.

Tasks:
1. Spec and tests. The maintainer locks.
2. Logout button that also clears cached user data.
3. Show the username from `/me`. Remove the mock `currentUser` endpoint.
4. Send signed-out visitors to login when they publish or like.
5. Hide "Forgot password?".

Breaks to try: logout keeps the query cache; a failed logout request still shows the user as logged out.

Done when: after logout no user data is on screen or in the cache, and a signed-out visitor who tries to publish lands on login.

## Later

- Password reset (FR-30 to FR-33) and password change: needs an email service. A new password deletes all sessions of the account. Opening the link must not use it up: a button does.
- Before the app is public: login rate limiting (OWASP level 1), a check against common passwords, security headers (`docs/tasks/security-headers.md`), `pnpm audit` in CI.
- The api check that only logged-in users publish: in the publish spec.
- Accepted gaps for a learning app: no email verification, no two-factor login.

## Retro

One entry per slice in `docs/logs/auth-slices.md`:

- Model, minutes, tokens, runs until green. "Unknown" is allowed, a guess is not.
- Every stop, every human correction, every wrong result found after green. For each one: what happened, the evidence, one cause from the table, and the smallest fix.
- Breaks the locked tests missed.
- One thing the maintainer now understands, and one they still do not.

| Cause | Fix goes to |
|---|---|
| The spec left it open or was wrong | spec template |
| The locked tests did not notice | the tests, and the list of breaks |
| The rule exists, but the agent did not find or follow it | a check in `pnpm check`; text only if no check can do it |
| No rule or knowledge existed | a question for `~/Projects/advisors` |
| The tool or permission blocked it | the generator, script or `implement-spec` |
| The model failed with a clear spec and rule | `~/Projects/ai-guru`, with the model name |

If Sonnet fails the same check three times it stops (`implement-spec` rule). Then a stronger model finishes the slice, and the retro says so. After slice 3, compare: which cause came up most often? That one gets fixed first. Three slices show where problems are, they do not prove which model is better.

## Knowledge, in `~/Projects/advisors/security/`

Read `READ.md` for the cards. They are "admitted": checked by an agent, not reviewed by the maintainer. Research, only when the slice needs it, in `research/raw/`:

- `2026-12-27-auth-owasp-checks.md`: the 21 tests and 10 review questions
- `2026-12-27-auth-why-off-the-shelf.md`: twelve problems to try by hand
- `2026-12-27-auth-sessions-or-jwt.md`, `2026-12-27-session-lookup-measured.md`
- `2026-12-27-auth-reset-and-email.md`: password reset

## Next prompt

> Read `docs/tasks/auth.md` ("How to work with the maintainer", "Every slice", slice 1), `docs/architecture/README.md`, D-015 and D-016 in `docs/decision-log.md`, and `docs/specs/login.md`. Do slice 1: server sessions, api only, on a branch from `main`. No quiz. Write the spec changes and the acceptance tests, covering every row of the ASVS table in slice 1, and leave the web criteria AC-LOGIN-19 to 22 as they are. Walk me through them and give me the exact `pnpm spec:lock` commands. I set the locks. Then work without me: start Sonnet with a fresh context and the `implement-spec` skill, with only the spec path, the locked tests and the full list of allowed paths. Do not help it mid-run. When `pnpm check` and `pnpm test:db` are green, try the breaks on a scratch copy and open the PR. Do not merge. Then ask me to explain what happens when a logged-out cookie is sent to `GET /me`, and write the retro entry. It also answers: which copies of the old rule did we miss, and what found them?
