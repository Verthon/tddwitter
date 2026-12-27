# Api errors

Status: locked
## Problem

An error body holds only an English text: `{ error: { en } }`. The web cannot tell "email taken" from "username taken" without comparing sentences, and a reworded sentence breaks it. An unknown address answers in plain text, not in the api's own format. Requirement: FR-28 (`docs/requirements/errors.md`), api part.

## Solution

Every api error carries a stable `code` next to the text: `{ error: { code, en } }`. The code is for the program, the text is for a person. The contract package lists the codes.

## Seam

The app from `createApp` with in-memory repositories, through `app.request`, on full paths. AC-ERRORS-08 checks the contract package directly.

## Commands

### Name every error

Actor: any client · Preconditions: none

- AC-ERRORS-01: Given an account with the same email, When `POST /api/auth/register`, Then 409 with code `EMAIL_TAKEN`.
- AC-ERRORS-02: Given a registered account, When `POST /api/auth/login` with a wrong password, Then 401 with code `INVALID_CREDENTIALS`.
- AC-ERRORS-03: Given no login, When `GET /api/auth/me`, Then 401 with code `UNAUTHENTICATED`.
- AC-ERRORS-04: Given a body that breaks a rule (register without a password; login without a password) or a timeline query with a bad limit, When it is sent, Then 400 with code `VALIDATION_FAILED`.
- AC-ERRORS-05: Given a body that is not valid JSON, When `POST /api/auth/login` or `POST /api/auth/register`, Then 400 with code `MALFORMED_JSON`.
- AC-ERRORS-06: Given an address the api does not have, When it is requested, Then 404 with code `NOT_FOUND`, as JSON.
- AC-ERRORS-07: Given storage fails with a message, When `GET /api/timeline`, Then 500 with code `INTERNAL_ERROR`, and the body does not contain that message.
- AC-ERRORS-08: Given an error body with a code that is not on the list, When it is checked against `errorBodySchema`, Then it is refused.

Every error in AC-ERRORS-01 to 07 also has a non-empty `en` text, no other field, and matches `errorBodySchema`.

## Implementation decisions

- Own format, not RFC 9457 problem details. The RFC allows this when an app already has a format that fits (`~/Projects/advisors/api-design/entries/own-error-format-may-fit-better.md`). There is one client, and it is ours.
- Codes: `EMAIL_TAKEN`, `INVALID_CREDENTIALS`, `UNAUTHENTICATED`, `VALIDATION_FAILED`, `MALFORMED_JSON`, `NOT_FOUND`, `INTERNAL_ERROR`. A code never changes its meaning; its text may change.
- `errorBodySchema` in the contract package lists the codes, so the api tests reject an unknown one. The web does not use this strict check: it accepts any code and treats an unknown one as a general failure, because an old open tab can meet a new code (D-013, `docs/specs/web-errors.md`).
- The web mock helper (`mockEndpoint`) builds error bodies of the contract type, so it must send a code too.
- One helper builds every error body, so a route cannot forget the code.
- The framework's own "not found" answer is plain text (`~/Projects/advisors/api-design/entries/hono-default-errors-plain-text.md`), so the app sets its own.
- Status codes and texts of today's errors stay as they are.

## Out of scope

- The web reading the code: `docs/specs/web-errors.md`.
- Which field broke the rule. The web checks its own forms first.
- `USERNAME_TAKEN`: arrives with usernames. The long validation text on register: fixed in the register spec.

## Open questions

None.
