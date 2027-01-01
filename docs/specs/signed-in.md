# Signed-in web

Status: locked
## Problem

The web greets every logged-in user as "John Doe", offers no way to log out, lets a signed-out visitor like and open the publish form, and can keep showing the old account after a login that replaces it. Requirements: FR-25 (web part), FR-26, FR-27, FR-36 (`docs/requirements/session.md`).

## Solution

The maintainer agreed to this behaviour on 2026-12-31:

1. A logged-in user sees their own username in the sidebar.
2. "Log out" in the sidebar ends the session on this device only, clears their data and opens the login page.
3. If logout fails, the app says so and still shows them as logged in.
4. A signed-out visitor who tries to like or publish, including by opening the create-post URL directly, goes to login and then lands on the home page. The attempted action is not repeated.
5. After switching accounts, the old account never shows, even if loading the new one fails.

Added on 2027-01-01, with the maintainer's "ok" of that day:

6. A person who logs in, registers or logs out and opens another page before the answer arrives stays on that page.

## Seam

- web: the whole app, `AppRoutes`, in browser tests on MSW.
- api: the username in the answers of register, login and `/me` is in `docs/specs/register.md` (AC-REGISTER-01) and `docs/specs/login.md` (AC-LOGIN-01, 07, 26).

"The signed-out navigation" is the Log in link in the sidebar and no Create Post link. "Signed out" as a precondition: `GET /api/auth/me` answers 401 `UNAUTHENTICATED`.

## Commands

### See who is logged in

Actor: user · Preconditions: logged in

- AC-SIGNEDIN-01: Given `/me` answers an account, When the app opens, Then the sidebar shows its username.

### Log out from the web app

Actor: user · Preconditions: logged in

- AC-SIGNEDIN-02: Given the home page, When the user presses "Log out", Then one `POST /api/auth/logout` with `Content-Type: application/json` is sent, the login page opens with the signed-out navigation, and the username is gone.
- AC-SIGNEDIN-03: Given posts the user likes are on screen, When they log out and open the home page again, Then the hearts show what the api answers now, not the likes of the old account.
- AC-SIGNEDIN-04: Given the api answers 500, or cannot be reached, When the user presses "Log out", Then an alert in the sidebar shows `core.error.generic`, the username stays and the page stays. Pressing "Log out" again when the api accepts opens the login page.

### Act without a login

Actor: visitor · Preconditions: signed out

- AC-SIGNEDIN-05: Given the timeline, When the visitor likes a post, Then the login page opens and no like is sent.
- AC-SIGNEDIN-06: Given `/me` has not answered yet, When the visitor likes a post and `/me` then answers 401, Then the login page opens and no like is sent.
- AC-SIGNEDIN-07: When the visitor opens `/create-post`, Then the login page opens instead of the form.
- AC-SIGNEDIN-08: Given the visitor was sent to login by a like, When they log in, Then the home page opens and no like is sent.
- AC-SIGNEDIN-09: Given `/me` answers 500, When `/create-post` opens, Then the form is shown: the web does not know that nobody is logged in.

### Switch accounts

Actor: user · Preconditions: logged in to one account, on `/login` or `/signup`

- AC-SIGNEDIN-10: Given `/me` fails from now on, When the user logs in to another account, Then the home page shows the new username and the old one is gone.
- AC-SIGNEDIN-11: Given `/me` is still loading the old account, When the user logs in to another account and the old answer arrives after that, Then the new username stays.
- AC-SIGNEDIN-12: Given likes of the old account were loaded, When the user logs in to another account, Then the hearts show the likes of the new account.
- AC-SIGNEDIN-13: Given `/me` fails from now on, When the user registers another account, Then the home page shows the new username and the old one is gone.

### Leave before the answer

Actor: anyone · Preconditions: the login, registration or logout was sent and its answer has not arrived

- AC-SIGNEDIN-14: Given a visitor sent the login form, When they open the sign-up page and the api then accepts the login, Then the sign-up page stays and the sidebar shows their username.
- AC-SIGNEDIN-15: Given a visitor sent the sign-up form, When they open the login page and the api then accepts the registration, Then the login page stays and the sidebar shows their username.
- AC-SIGNEDIN-16: Given a user pressed "Log out", When they open the home page and the api then accepts the logout, Then the home page stays with the signed-out navigation, the username is gone, and the hearts show what the api answers now.

## Implementation decisions

- Contract: `accountSchema` gets `username: z.string()`. Register, login and `/me` all answer `{ id, username, email }`, with the username as it was typed at registration. `currentUser` leaves the endpoint list, with its mock, its builder and its hand-written type.
- api: `SignedInAccount` gets the username. No SQL change: the repository returns it already.
- `ofetch` sends no `Content-Type` for a request without a body, and the api refuses such a logout with 400 (AC-LOGIN-25). The logout service sets the header itself.
- Cached data belongs to one account: `docs/architecture/web/data-layer.md`, rule 8. Login and register store the account from their answer as the `/me` data and do not ask `/me` again. This replaces the refetch in `useLogin` and `useRegister`, so the own test that counts `/me` requests in `RegisterPage.browser.spec.tsx` changes: assert that the new account is shown.
- `queryClient.clear()` alone is not enough: a mounted component keeps the last result it got, and a request that is still running can write its answer later. Stop running requests first, and make mounted users of `/me` notice the change.
- Whether a visitor is signed out is decided by the answer of `/me`: a 401 or 403. A like pressed before the answer waits for it, unless the browser is offline (AC-WEBERRORS-18). When `/me` fails otherwise, the action goes on and the api decides.
- `/create-post` shows its page inside the shell only after `/me` answered. Until then the shell is shown with a loader. A signed-out visitor is redirected with `replace`, so the Back button does not lead into the redirect again.
- "Log out" is disabled while its request runs. Its failure follows `docs/architecture/web/errors.md`, rule 7.
- The redirect after login, registration and logout belongs to the `mutate` call, which the library skips when the component that made it is gone. Cache work belongs to the options, which always run. Rule: `docs/architecture/web/data-layer.md`, rule 10.
- A person who stays keeps a page with mounted queries. Removing a query does not refresh a mounted page, so the queries in use are reset and ask the api again. Only queries nobody uses are removed. Do not wait for these requests before the redirect: waiting lets the "Log out" button disappear first, and the redirect is lost.
- Texts are already in `core/i18n/en.json`: `core.auth.sidebar.logout` and `core.auth.sidebar.avatarAlt`.
- The default MSW handler of logout answers 204.

## Building blocks

1. `contract/src/auth.ts` and `contract/src/endpoints.ts`, as above.
2. `pnpm gen mutation core/auth logout --invalidates core/auth`. Then edit the hook: it drops the cache instead of invalidating, and opens the login page.

The guard of the like and of `/create-post` is written by hand.

## Out of scope

- The api refusing a like or a post without a login: those endpoints are still mocks. It belongs to their specs, together with what the web does when a login ended while the page was open. Until then the redirect is a help for the visitor, not a protection.
- Other open tabs noticing a logout before their next `/me`.
- Mocks that know who is logged in: with `pnpm dev:mock`, `/me` still answers an account after a logout.
- Returning to the page the visitor came from.
- A user who presses "Log out" and opens `/create-post` before the answer keeps the form while signed out, and "Post" shows the general error. The maintainer accepted this on 2027-01-01: D-032.

## Open questions

None.
