# Login

Status: locked
## Problem

A login lives in tokens the server cannot take back: a copied login keeps working for up to 15 minutes after logout, and the web would need renewal that is safe across tabs. Requirements: FR-07, FR-24, FR-25, FR-34 (`docs/requirements/session.md`). Reasons: D-015.

## Solution

- api: `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`. Login starts a server session: a random ID in one cookie, and its hash with the account in Postgres. Every request that needs a user looks the session up.
- A session ends at logout, after 30 days without use, or 90 days after login, whichever comes first.
- Each login has its own session, so several devices stay logged in.
- Register and login share one Argon2id `passwordHasher`.
- web: unchanged. The login page and the signed-in state use the real api on relative `/api/auth/*` paths.
- This replaces JWT access tokens and rotating refresh tokens (D-015).

## Seam

- api: the auth HTTP routes via `app.request`, built by `createApp` with in-memory repositories and the real `passwordHasher`. Accounts are created through `POST /register`, which needs a username since `docs/specs/register.md`. Paths are relative to `/api/auth` (`/login` is `/api/auth/login`). Time is moved with `vi.setSystemTime` (only `Date` is faked).
- web: the login page (`LoginPage`) and, for the signed-in flow, `AppRoutes` at `/login`, in a browser test (`renderWithProviders`), with MSW handlers on relative `/api/auth/*` paths.

Requests to `POST /login` and `POST /logout` send `Content-Type: application/json` unless an AC says otherwise.

"The session cookie" is `__Host-session` with exactly `Max-Age=7776000; Path=/; HttpOnly; Secure; SameSite=Strict`. "Cleared" is the same cookie with an empty value and `Max-Age=0`. "Refused as signed out" is 401 `{ error: { code: "UNAUTHENTICATED", en: "Unauthorized" } }`.

## Commands

### Log in

Actor: visitor · Preconditions: an account registered with `user@example.com` / a valid password

- AC-LOGIN-01: Given a registered account, When `POST /login` with its email and password, Then 200 `{ id, username, email }` and one cookie, the session cookie, with a value of 43 base64url characters.
- AC-LOGIN-02: Given a registered account, When `POST /login` with a wrong password, Then 401 `{ error: { code: "INVALID_CREDENTIALS", en: "Invalid email or password" } }` and no `Set-Cookie`.
- AC-LOGIN-03: Given no account for the email, When `POST /login`, Then the same 401 body as AC-LOGIN-02 and no `Set-Cookie`.
- AC-LOGIN-04: Given a body from this table, When `POST /login`, Then 400 `{ error: { code: "VALIDATION_FAILED", en: <message> } }` with the message from the table, and no `Set-Cookie`.

  | Body | `error.en` |
  |---|---|
  | password missing, empty, or not a string | `Password is required` |
  | password longer than 128 characters | `Password must be at most 128 characters` |
  | email missing, empty, not a string, or not an email | `Invalid email format` |
- AC-LOGIN-05: Given a malformed JSON body, When `POST /login`, Then 400 `{ error: { code: "MALFORMED_JSON", en: "Malformed JSON body" } }` and no `Set-Cookie`.
- AC-LOGIN-06: Given the account lookup throws, When `POST /login`, Then 500 `{ error: { code: "INTERNAL_ERROR", en: "Something went wrong" } }`, no `Set-Cookie`, and the error is logged once.
- AC-LOGIN-13: Given a session in the cookie, When `POST /login` succeeds, Then the response sets a new session ID, the old one is refused as signed out, and other sessions of the account keep working. When the login is refused, Then no `Set-Cookie` and the old session keeps working.
- AC-LOGIN-24: Given correct credentials as JSON text with `Content-Type: text/plain`, When `POST /login`, Then 400 `{ error: { code: "MALFORMED_JSON", en: "Malformed JSON body" } }` and no `Set-Cookie`.
- AC-LOGIN-26: Given an account registered as `User@Example.com`, When `POST /login` with the email in another case, Then 200, with the username and the email as they were registered.

### Read the current account

Actor: any client · Preconditions: none

- AC-LOGIN-07: Given a logged-in session, When `GET /me` with its cookie, Then 200 `{ id, username, email }` of that account.
- AC-LOGIN-08: Given no session cookie, or one with a made-up ID, When `GET /me`, Then refused as signed out.
- AC-LOGIN-14: Given a session whose account no longer exists, When `GET /me`, Then refused as signed out.

### Stay logged in

Actor: logged-in client · Preconditions: a session started at T

- AC-LOGIN-09: Given two sessions started at T, When only one is used at T + 30 days - 1 s, Then at T + 30 days + 1 s the used one works and the other is refused as signed out.
- AC-LOGIN-10: Given a session used at T + 29 days and T + 58 days, When it is used again more than 30 days after that, Then refused as signed out.
- AC-LOGIN-11: Given a session used every 25 days, When it is used at T + 90 days - 1 s and at T + 90 days + 1 s, Then it works and then is refused as signed out.
- AC-LOGIN-12: Given two logins of the same account without a cookie, When both are used in turn, Then both work and their session IDs differ.

### Log out

Actor: any client · Preconditions: none

- AC-LOGIN-15: Given two sessions of one account, When `POST /logout` with the cookie of the first, Then 204, the session cookie is cleared, a copy of the old cookie is refused as signed out, and the second session keeps working.
- AC-LOGIN-16: Given no session cookie, or one with a made-up ID, When `POST /logout`, Then 204 and the session cookie is cleared.
- AC-LOGIN-25: Given a logged-in session, When `POST /logout` with the content type of an HTML form, or with none, Then 400 `{ error: { code: "MALFORMED_JSON", en: "Malformed JSON body" } }`, no `Set-Cookie`, and the session keeps working.

### Store sessions

Actor: the api · Preconditions: none

- AC-LOGIN-23: Given a login, a later use and a logout, Then the session repository was given the SHA-256 hex digest of the session ID and never the ID itself. Given that digest as the cookie value, When `GET /me`, Then refused as signed out.

### Store passwords

Actor: visitor registering · Preconditions: none

- AC-LOGIN-17: Given two accounts registered with the same password, When the repository saves them, Then each `passwordHash` is `$argon2id$v=19$m=19456,t=2,p=1$<22-char base64 salt>$<43-char base64 hash>` and the two differ.
- AC-LOGIN-18: Given a 128-character password, When registering and then logging in with it, Then 201 and 200. Given a 129-character password, When registering, Then 400.

### Log in from the web app

Actor: visitor in the browser · Preconditions: on `/login`

- AC-LOGIN-19: Given the login page, When the user submits email and password, Then the app sends `POST /api/auth/login` (same origin, relative path) with JSON `{ email, password }` and navigates to `/`.
- AC-LOGIN-20: Given the API answers 401 with code `INVALID_CREDENTIALS`, When the user submits, Then an `alert` shows `core.auth.login.error.invalidCredentials`, the submit button is enabled again and the user stays on `/login`.
- AC-LOGIN-21: Given the API answers 500 or the request fails, When the user submits, Then an `alert` shows `core.error.generic`, the submit button is enabled again and the user stays on `/login`.
- AC-LOGIN-22: Given `GET /api/auth/me` answers 401 (signed out: the sidebar shows the Log in link, no Create Post link), When the user logs in and `GET /api/auth/me` now answers `{ id, username, email }`, Then the signed-in navigation shows (Create Post link) and the Log in link is gone.

## ASVS 5.0 coverage

| Rule | ASVS 5.0 | Checked by |
|---|---|---|
| The database holds a hash, never the ID | 7.2.3 | AC-LOGIN-01 (length), AC-LOGIN-23 |
| Logging in again gives a new ID and ends the old one | 7.2.4 | AC-LOGIN-13 |
| After logout a copied cookie does not work | 7.4.1 | AC-LOGIN-15 |
| Time without use and the fixed maximum each end the session | 7.3.1, 7.3.2 | AC-LOGIN-09, 10, 11 |
| A deleted account's sessions stop working | 7.4.2 | AC-LOGIN-14, and the `test:db` specs below |
| Login and logout refuse a request that is not JSON by `Content-Type` | 3.5.2 | AC-LOGIN-24, 25 |
| Cookie attributes are exact, also on logout | 3.3.1 to 3.3.4 | AC-LOGIN-01, 15, 16 |

## Implementation decisions

### To build

- Response bodies: login 200 and `/me` 200 `{ id: number, username: string, email: string }`; logout 204 with no body. Error bodies follow `docs/specs/errors.md`. Login failures never say which of email or password was wrong.
- Failure types: login `MALFORMED_JSON | VALIDATION_ERROR | INVALID_CREDENTIALS` (400, 400, 401); session lookup `INVALID_SESSION` (401 `UNAUTHENTICATED`). Exhaustive `switch` with `assertNever` (`docs/architecture/api/route.md`).
- Session ID: 32 random bytes from `node:crypto`, base64url. Only its SHA-256 hex digest reaches the repository. No salt and no slow hash: the ID is already 256 random bits.
- Session lookup, on every request that needs a user: hash the cookie value, find the session, check both limits, then load the account with `accountRepository.findById`. A miss at any step is `INVALID_SESSION`. A middleware built by `createRequireAuth(sessionService)` does this, so later protected routes get the same check; `/me` uses it and answers with the account it found.
- Limits: a session is live while the last recorded use is less than 30 days ago and the login less than 90 days ago. The second limit never moves.
- Recording use: at most once a day per session, so most requests write nothing. A use is recorded when the last recorded one is at least 24 hours old. So a session can end up to one day before 30 full days without use. Unit-tested below the seam: a use within the day writes nothing.
- Login with a session cookie: check the password, save the new session, then delete the session that was sent.
- Cookie: `setCookie`/`deleteCookie` from `hono/cookie`. The browser keeps it for 90 days and it is set only at login; the server decides when the session ends. The `__Host-` name makes the browser refuse the cookie without `Secure`, with a `Domain` or with another path (ASVS 3.3.3). `Set-Cookie` only on a successful login, and on logout.
- Content type: `POST /login` and `POST /logout` require the media type `application/json` (parameters such as `charset` allowed), also when there is no body. An HTML form on another site cannot send it. The code is `MALFORMED_JSON`, because the list in `docs/specs/errors.md` stays as it is. Other routes do not change.
- Schema: one new migration adds `sessions` and drops the token table of the old login; its down migration restores that table. Existing migrations are not edited, and there is no data to keep. `sessions`: `id_hash TEXT PRIMARY KEY`, `account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE` with an index, `created_at` and `last_used_at` `TIMESTAMPTZ NOT NULL`. Both times come from the app, not from `NOW()`.
- `test:db` spec for the SQL adapter, because the acceptance tests run on the in-memory one: save and find by hash; an unknown hash finds nothing; recording use changes only the last use; deleting one session keeps the others of the account; a session for an unknown account is refused; deleting the account row deletes its sessions.
- Ports: `SessionRepository` with `save`, `findByHash`, `recordUse` and `deleteByHash`; SQL and in-memory adapters. Lookups that find nothing aren't failures; infrastructure errors are thrown.
- Seam modules the acceptance tests import (they exist, and the parts that are missing throw "not implemented"; replace bodies freely, but keep the names, the port's methods and fields, and the deps keys): `passwordHasher` (`auth/password/passwordHasher.ts`, finished), `SessionRepository` (`auth/repository/sessionRepository.ts`), `createInMemorySessionRepository()` (`auth/repository/inMemorySessionRepository.ts`), `createSessionService({ accountRepository, sessionRepository, verifyPassword })` (`auth/session/sessionService.ts`), `createSessionRoutes({ sessionService })` (`auth/route/sessionRoutes.ts`), `createApp({ registerService, sessionService, timelineService })` (`app.ts`).
- Remove everything only the old login used: its endpoint in the contract list, config, token modules, repositories, tests, the signing secret in `env.ts` and `docker-compose.yml`, and the secret's steps in `README.md`. `scripts/check-removed-words.mjs`, part of `pnpm check`, lists what is left. `truncateAllTables` names `sessions` instead of the old table.
- Clock: the limits use `Date.now()`, so tests can fake `Date`.

### Already built, do not change

- Login validation: `email` a valid email up to 254 characters; `password` a string of 1 to 128 characters. Login does not apply the register password policy (a minimum length), so a policy change never locks out existing accounts.
- Unknown email: still run one `verify` against a fixed dummy Argon2id hash, so the response time doesn't reveal whether the email exists. Unit-tested below the seam, not an AC.
- Password hashing (decision 9): `passwordHasher = { hash, verify }`, two standalone functions (safe to pass detached), on `node:crypto` `argon2("argon2id", …)`: `memory: 19456` (KiB), `passes: 2`, `parallelism: 1`, 16-byte random salt, 32-byte tag. Stored as the PHC string in AC-LOGIN-17 (unpadded standard base64). `verify` parses the PHC string, recomputes with its parameters and compares with `timingSafeEqual`. Register takes `hashPassword: passwordHasher.hash`; the session service takes `verifyPassword: passwordHasher.verify`. `index.ts` wires both.
- Password maximum: 128 characters (JS string length) for register and login, replacing bcrypt's 72. Why 128: NIST SP 800-63B and the OWASP Authentication Cheat Sheet ask verifiers to allow at least 64 characters, so 128 leaves room for passphrases. Argon2id's cost is set by `m` and `t`, not by input length (the password is hashed once into the initial block H0, RFC 9106 §3.2), so the cap bounds request size rather than hashing time. 128 UTF-16 units are at most 384 bytes of UTF-8.
- web: the auth services and the MSW handlers already use `${apiBase}/auth` (relative `/api/auth`). `MeResponse` is `{ id: number; username: string; email: string }`. On login success the answer becomes the `me` data (`docs/specs/signed-in.md`) and the app navigates to `/`. The code `INVALID_CREDENTIALS` shows `core.auth.login.error.invalidCredentials`; anything else shows `core.error.generic` (both keys already in `core/i18n/en.json`), in an element with `role="alert"`.

## Out of scope

- Web logout UI and redirecting signed-out users away from protected pages: `docs/specs/signed-in.md`.
- Deleting ended sessions from the table: they no longer work, but their rows stay.
- A list of active sessions, and "log out everywhere".
- Rate limiting and lockout after failed logins.
- The `/user` profile endpoint.
- Migrating existing bcrypt hashes (no production data).
- Register: `docs/specs/register.md`.

## Open questions

- [non-blocking] Acceptance tests use the real Argon2id hasher, so each register or login costs one hash (the suite runs in about 1 s).
