# Web errors

Status: locked
## Problem

When register, publish or like fails, the user sees nothing. When the timeline or a post cannot load, they see technical text, and a failed refresh removes the posts they were reading. Requirements: FR-28, FR-29, FR-22 (the message only).

## Solution

One way to show a failure, as in `docs/architecture/web/errors.md`. The api sends a code, the web chooses the words. The maintainer agreed to this behaviour on 2026-12-27:

1. Register or publish fails: a message at the form, everything typed stays, the same button tries again.
2. The email is already used: the message says so.
3. A like fails: the heart stays as it was, with a short message next to it.
4. The timeline or a post cannot load: a message with "Try again". A post that does not exist: "Post not found", without it.
5. A refresh or older posts fail: the posts on screen stay, with a small message. Older posts also get "Try again".
6. Anything else: "Something went wrong. Please try again". Technical text never appears.

Added on 2027-01-01, with the maintainer's "ok" of that day:

7. A person who is offline and logs in, registers, publishes, likes or unlikes sees an error at once. The action does not run by itself after reconnecting.

## Seam

The whole web app, `AppRoutes`, in browser tests on MSW.

## Commands

### Register with a failure

Actor: visitor · Preconditions: the form is filled in with valid values

- AC-WEBERRORS-01: Given the api answers 409 `EMAIL_TAKEN`, When the visitor submits, Then an alert says the email is already used, all four fields keep their values, and the visitor stays on the page.
- AC-WEBERRORS-02: Given the api answers 500, or cannot be reached, When the visitor submits, Then an alert shows the general text and the fields keep their values.
- AC-WEBERRORS-03: Given a failed attempt, When the visitor presses the same button again and the api accepts, Then the same username, email and password are sent and the timeline opens.
- AC-WEBERRORS-04: Given the api answers with a code the web does not know, When the visitor submits, Then an alert shows the general text.

### Publish with a failure

Actor: user · Preconditions: text is typed

- AC-WEBERRORS-05: Given the api answers 500, When the user publishes, Then an alert shows the general text, the text stays in the field, and the user stays on the page.
- AC-WEBERRORS-06: Given a failed attempt, When the user presses the same button again and the api accepts, Then the same text is sent and the timeline opens.

### Like with a failure

Actor: user · Preconditions: the timeline is open

- AC-WEBERRORS-07: Given the api answers 500, When the user likes a post, Then the heart still offers "Like", and an alert with the general text is in that post and in no other.
- AC-WEBERRORS-08: Given a liked post and the api answers 500, When the user takes the like back, Then the heart still offers "Unlike", and an alert is in that post.
- AC-WEBERRORS-09: Given a failed like, When the user presses the heart again and the api accepts, Then the heart changes and the alert is gone.

### Read with a failure

Actor: anyone

- AC-WEBERRORS-10: Given the timeline cannot load (500, 400, or no connection) and nothing is on screen, When the page opens, Then an alert says so with "Try again", the navigation stays, and pressing it loads the posts without reloading the page.
- AC-WEBERRORS-11: Given a post cannot load (500), When its page opens, Then an alert says so with "Try again", and pressing it loads the post.
- AC-WEBERRORS-12: Given a post does not exist (404 `NOT_FOUND`), When its page opens, Then an alert says "Post not found", without "Try again".
- AC-WEBERRORS-13: Given posts are on screen and a refresh answers 500, Then the posts stay and exactly one small message says the refresh failed.
- AC-WEBERRORS-14: Given older posts cannot load (500), When the reader reaches the end, Then the posts stay, an alert says so with "Try again", nothing is asked again on its own, and pressing it loads the older posts.
- AC-WEBERRORS-15: Given the like counts of all posts answer 500, When the timeline opens, Then the posts are shown with exactly one small message with the general text.

### Act while offline

Actor: anyone · Preconditions: the browser reports that it is offline, and the api cannot be reached

- AC-WEBERRORS-16: Given the login form is filled in, When the visitor submits, Then an alert shows the general text, the fields keep their values, and after reconnecting the login is not sent again.
- AC-WEBERRORS-17: Given the timeline is open and `/me` has answered, When the user likes a post, Then an alert with the general text is in that post, the heart still offers "Like", and after reconnecting the like is not sent again.
- AC-WEBERRORS-18: Given the timeline is open and `/me` has not answered, When the user likes a post, Then the same happens as in AC-WEBERRORS-17.

In every case the api's own `en` text is not on the page.

## Implementation decisions

- `ErrorCode` to text is one map in the web, checked by the compiler to use existing texts. A code without its own text, an unknown code and an error without a code use `core.error.generic`.
- The web reads the code with a tolerant check: any string is a valid code. The strict `errorBodySchema` stays for the api (AC-ERRORS-08).
- No component, page or hook reads `error.message`. A lint rule refuses it.
- A query without data throws to an error boundary in the page area, inside the shell. The only exception is a 404 on the page of one post, which that page shows itself, also when the post was loaded before. "Try again" resets the query, it does not reload the page.
- Some queries only add detail to a page: the like counts, and who is logged in. They never throw. A 5xx or network failure shows one small message. A 4xx, such as 401 on `/me`, shows nothing.
- `QueryCache.onError` of the app's `queryClient` shows the small message. The test provider copies its config. Older posts are the exception: they show their failure in the list.
- The small message is a Base UI toast (`base-ui` skill). Its list is rendered inside `AppRoutes`. The same text is never shown twice at the same time.
- `core/auth` moves to the shape of `docs/architecture/web/data-layer.md`: `apiFetch`, one file per endpoint, no own `retry`. Its lint exemptions go, and also those of `useRegister.ts` and `RegisterForm.tsx`. Unused code for `currentUser` goes; the endpoint and its mock went with `docs/specs/signed-in.md`.
- Mutations run without asking whether the browser is online, as one default in the app's `queryClient`. The test provider copies all its defaults except the retry of queries. Register, publish and unlike get the same default, so they have no offline test of their own. Queries keep the library's default, because they should still wait and refetch after reconnecting.
- A like pressed while the browser is offline does not wait for `/me`: it goes on and fails like any other. This is checked once, at the press. A like pressed online that is already waiting keeps waiting if the connection drops.
- Who is logged in and wrong credentials are decided by status or code, never by text.

## Out of scope

- Sending signed-out users to login when they like or publish: `docs/specs/signed-in.md`.
- The limits of the register form, and the message for a taken username: `docs/specs/register.md`.
- `pnpm gen` creating the failure path.
- Keeping an offline action and sending it later: the app is not offline-first.

## Open questions

None.
