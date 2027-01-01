# Register

Status: locked
## Problem

The register form asks for a username and drops it, sends the visitor to the home page without logging them in, and accepts passwords the api refuses. `Anna@example.com` and `anna@example.com` can be two accounts. Requirements: FR-01 to FR-06, FR-21 to FR-23, and FR-28 for this form (`docs/requirements/register.md`).

## Solution

The maintainer agreed to this behaviour on 2026-12-28:

1. A visitor registers with a username, email and password, and is logged in straight away. If they were logged in to another account in that browser, that session ends.
2. A username has 3 to 15 characters: letters, numbers and `_`. It can never be changed.
3. `Anna` and `anna` are the same username. Case does not matter in emails either, for registering or logging in.
4. If the username is taken, the form says so. The same goes for the email. Everything typed stays in the form.
5. A new password needs 15 to 128 characters, and the form and the api agree on that. Existing accounts still log in with shorter ones.

## Seam

- api: the app from `createApp({ registerService, sessionService, timelineService })` with in-memory repositories and the real `passwordHasher`, through `app.request`, on full paths. The factories of the three services keep the deps they have today.
- web: `AppRoutes` at `/signup`, in browser tests on MSW.

Requests send `Content-Type: application/json` unless an AC says otherwise. "The session cookie" is defined in `docs/specs/login.md`. "Refused" means the status and code given, a non-empty `en`, and no `Set-Cookie`.

## Commands

### Register

Actor: visitor · Preconditions: none

- AC-REGISTER-01: Given a free username and email, When `POST /api/auth/register` with `{ username, email, password }`, Then 201 `{ id, username, email }` and one cookie, the session cookie, and `GET /api/auth/me` with it answers that account.
- AC-REGISTER-02: Given an account with the username, also when it differs only in case, When another visitor registers with it, Then refused with 409 `USERNAME_TAKEN`, and the refused email is still free.
- AC-REGISTER-03: Given an account with the email, also when it differs only in case, When another visitor registers with it, Then refused with 409 `EMAIL_TAKEN`, and the refused username is still free.
- AC-REGISTER-04: Given two visitors who register with the same username at the same moment, Then exactly one gets 201 and the other is refused with 409 `USERNAME_TAKEN`.
- AC-REGISTER-05: Given a body from this table, When it is sent, Then refused with 400 `VALIDATION_FAILED` and the message from the table.

  | Body | `error.en` |
  |---|---|
  | username missing, 2 characters, 16 characters, with a `-`, with a space or line break around it, or with a letter outside a-z | `Username must be 3 to 15 characters: letters a-z, numbers and _` |
  | email missing | `Invalid email format` |
  | password missing | `Password is required` |
  | password of 14 characters | `Password must be at least 15 characters` |
- AC-REGISTER-06: Given usernames of exactly 3 and exactly 15 characters, with capitals, numbers and `_`, When they are sent, Then 201.
- AC-REGISTER-07: Given a password of 15 characters without numbers or symbols and with spaces at both ends, When registering, Then 201. It logs in as typed, and does not log in without the spaces.
- AC-REGISTER-08: Given a valid body as JSON text with `Content-Type: text/plain`, When it is sent, Then refused with 400 `MALFORMED_JSON`, and no account exists.
- AC-REGISTER-09: Given a session in the cookie, When registering succeeds, Then the old session is signed out and the new one works. When registering is refused, Then the old session keeps working.
- AC-REGISTER-10: Given the session cannot be stored, When registering, Then 500 `INTERNAL_ERROR` and no `Set-Cookie`. The account exists: the visitor can log in later.

### Register from the web app

Actor: visitor in the browser · Preconditions: on `/signup`, signed out

- AC-REGISTER-11: Given valid values, When the visitor submits, Then exactly `{ username, email, password }` is sent, the timeline opens, and the navigation is the signed-in one (Create Post link, no Log in link).
- AC-REGISTER-12: Given the api answers 409 `USERNAME_TAKEN`, When the visitor submits, Then an alert shows `core.error.usernameTaken`, all four fields keep their values, and the visitor stays on the page.
- AC-REGISTER-13: Given a username of 2 characters, of 16 characters, or with a `-`, When the visitor submits, Then `core.auth.register.error.usernameFormat` is shown, the username field is invalid, and nothing is sent.
- AC-REGISTER-14: Given a password of 14 characters, When the visitor submits, Then `core.auth.register.error.passwordMinLength` is shown and nothing is sent. With 15 characters it is sent.
- AC-REGISTER-15: Given a password of 129 characters, When the visitor submits, Then `core.auth.register.error.passwordMaxLength` is shown and nothing is sent.

"Email taken", a failure of the api and a lost connection: `docs/specs/web-errors.md`, AC-WEBERRORS-01 to 04. Logging in with another case of the email: AC-LOGIN-26.

## Implementation decisions

- Contract: `registerRequestSchema` gets `username: z.string()`. The code `USERNAME_TAKEN` is already on the list. The response is `{ id, username, email }`.
- Username rule: `^[A-Za-z0-9_]{3,15}$`, never trimmed. Only a-z, so two usernames cannot look the same through letters of another alphabet.
- Password: minimum 15, for register only. No rule about kinds of characters. Never trimmed.
- Uniqueness is decided by the database when the account is saved. There is no "is it free?" lookup before it, because two visitors can both get "yes". `AccountRepository.save` fails with `DUPLICATE_USERNAME` or `DUPLICATE_EMAIL`; the route answers 409 `USERNAME_TAKEN` "Username already exists" or `EMAIL_TAKEN` "Email already exists". When both are taken, either one may be named.
- Username and email are stored as typed and compared in lower case. `findByEmail` compares the same way. The in-memory adapter follows both rules.
- The SQL adapter tells the two apart by the constraint name of the unique violation. An unknown constraint is rethrown.
- Migration, one new file, `api/db/migrations/1738175300000_add_username_to_accounts.sql`. Existing migrations are not edited.
  - `username TEXT NOT NULL`, with a check on the username rule. Accounts from before get `user_<id>`.
  - Unique indexes `accounts_username_lower_key` on `lower(username)` and `accounts_email_lower_key` on `lower(email)`. They replace the old unique constraint and index on `email`.
  - If two old accounts differ only in the case of the email, the migration fails and changes nothing. A person has to choose which one stays.
  - The down migration restores the old constraint and index and drops the column.
- Seeds: `001_accounts.sql` gives a new `user<N>@example.com` the username `user<N>`. It never changes an account that exists, because a username never changes, and it skips a row whose username or email is taken. So it succeeds on an empty database, a second time, and on one that had the accounts before the migration.
- Session: the register route saves the account, then starts a session the way login does: save the new one, then delete the one that was sent. `sessionService` offers this as a method that login uses too. `POST /register` uses `requireJsonContentType`.
- Account and session are two writes, not one transaction. If the second fails, the account stays and the visitor logs in (AC-REGISTER-10).
- web: the form checks the same limits as the api. After success the answer becomes the `me` data before `/` opens, like `useLogin` (`docs/specs/signed-in.md`). `USERNAME_TAKEN` gets its text in the one map of `errorMessageKey`. The texts are already in `core/i18n/en.json`; remove `core.auth.register.error.usernameMinLength`, which nothing uses then.
- `test:db` specs, because the acceptance tests run on the in-memory adapter: username and email each refused in another case, with the right failure; two saves of one username at the same moment, one wins; the account is found by email in another case and keeps the case as typed; a username that breaks the rule is refused by the database; the migration on a database with old accounts gives each a username, and its down migration works.

## Out of scope

- Showing the username: `docs/specs/signed-in.md`.
- Hiding that an email has an account: it needs email verification. Look at it again before strangers can register.
- Verifying the email, a check against common passwords, rate limiting: before the app is public (`docs/tasks/auth.md`, "Later").
- Reserved usernames such as `admin`.
- Linking posts to accounts (publish spec).
- A minimum on the login form: it still asks for 6 characters.

## Open questions

None.
