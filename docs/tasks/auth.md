# Auth for the MVP

Status: slice 0 started 2026-12-27 and implemented; its PR and retro are open.

## Goals

1. Finish auth for the MVP, spec-first, while the maintainer learns the backend ideas behind it. Understanding comes before speed.
2. Learn what stops an agent from doing a slice alone. Every slice ends with a retro.

## How to work with the maintainer

- They are a frontend developer and have never built a production backend.
- One concept at a time, starting from a frontend problem they know. Ask one question per concept, and continue when they can answer in their own words.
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
| 2 | slice 1 | How long may a login last at most, even for someone active every day? (FR-24 has only 30 days without use) | 90 days. A judgment, not a standard |
| 3 | slice 2 | May registration tell a visitor that an email is taken (FR-22)? It shows who has an account. Hiding it needs email verification | Keep FR-22 for the MVP. Look at it again before strangers can register |
| 4 | slice 2 | Minimum password length: 12 today (FR-06), NIST asks for 15 when the password is the only factor | 15 |
| 5 | reset | Can a logged-in user change their password? Not in the requirements; OWASP ASVS level 1 expects it | Yes, built with password reset |

Most auth requirements are still "Assumed". The maintainer confirms those of a slice when they review its tests.

## Before slice 0

- `docs/requirements/` and D-015 are on `origin/main` since PR #7. Update local `main` and start from it, not from `review-leftovers`.
- Commit this file.
- One branch and one PR per slice.

## Every slice

| Step | Who | Output |
|---|---|---|
| 1. Concepts and questions | strong model with the maintainer | the maintainer's own answers |
| 2. Spec and acceptance tests | strong model | `Status: draft` |
| 3. Review, then `pnpm spec:lock <name>`, at the end of the same discussion as step 2 | maintainer | locked tests, for every spec the slice changes. Agents never lock |
| 4. Implement, without the maintainer | **Sonnet, fresh context**, started by the strong model, `implement-spec` skill | green `pnpm check`, also `pnpm test:db` when SQL changes |
| 5. Break it on purpose, then open the PR, without the maintainer | strong model, on a scratch copy | which breaks the locked tests miss, and an open PR |
| 6. Explain one request back | maintainer | gaps in understanding, then the merge |
| 7. Retro | strong model writes, maintainer reads | one entry in `docs/logs/auth-slices.md` |

The prompt for step 4 holds only the spec path, the locked tests and the allowed paths. If Sonnet needs more than that, the need itself is a finding. Do not help it mid-run: let it stop and report.

## Slice 0: error format

Requirement: FR-28, api part. Bodies are only `{error:{en}}` today.

- Concept: why the web needs a stable code and not only a message.
- Every api error gets a stable code next to the message. The login spec and its tests change once, here.
- Read: `~/Projects/advisors/api-design/INDEX.md`, the rows on error formats.

Done when: every existing api error has a code, and the contract package describes it.

State, 2026-12-27: `docs/specs/errors.md` (draft) and 11 acceptance tests are written, and the code is implemented. Steps:

1. Done 2026-12-27: the maintainer reviewed the spec and the tests.
2. Done 2026-12-27, approved by the maintainer: the codes are in the expected error bodies in `docs/specs/login.md` and its api test (18 checks). Nothing else in that test changed.
3. Done 2026-12-27: the maintainer set the lock: `pnpm spec:lock errors` and `pnpm spec:lock login`.
4. Done 2026-12-27 by Opus in the same session, at the maintainer's request, and before the lock. For the retro: this slice says nothing about Sonnet, and the planned paths missed the callers of the web mock helper (`web/src/engagement/mocks/`, `web/src/timeline/mocks/`).
5. Break it on purpose: done 2026-12-27, the locked tests caught all 8 breaks. Left: the maintainer explains one request back, then the retro.

## Slice 1: sessions, api only

Spec: `docs/specs/login.md`. Requirements: FR-07, FR-24, FR-25.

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
4. Remove JWT everywhere.

Task 4 reaches outside `api/src/auth/`, and `implement-spec` forbids that unless the prompt lists the paths. List them: `api/src/index.ts`, `api/src/app.ts` (the auth routes are mounted at the refresh cookie path), `api/src/infra/env.ts`, `docker-compose.yml`, `contract/src/endpoints.ts`. The strong model does these before step 4: AC-CONTRACT-05 in `docs/specs/api-contract.md` and its test, `GOAL.md` line 11, `arch/adr/jwt.md`, `arch/diagrams/auth-flow.md`, and the JWT and refresh pages of the `hono-api` skill. Old pages would lead Sonnet back to JWT.

Breaks to try in step 5: store the ID in plain text; logout only clears the cookie; ignore the fixed maximum; keep the old session at login; skip the account lookup.

Done when: logout ends the session at once, other devices stay logged in, and all five breaks turn a locked test red.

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

> Read `docs/tasks/auth.md` (slice 0) and `docs/specs/errors.md`. Explain in a few lines why the web needs an error code and not only a text, and ask me one question about it. Then walk me through the tests in `api/src/errors/__tests__/errors.acceptance.spec.ts`. After that, ask for my approval to add the codes to the locked login tests. Do not implement anything: Sonnet does that in its own session.
