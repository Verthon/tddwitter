# Sessions and cookies

The Hono mechanics for login with a server session. Limits, status codes and the cookie's exact attributes come from `docs/specs/login.md`; why sessions: D-015 in `docs/decision-log.md`. Everything below uses `hono/cookie`, `hono/factory` and `node:crypto`. No package to add.

## Session ID and its hash

See `createSessionId` and `hashSessionId` in `api/src/auth/model/sessionId.ts`.

- 32 random bytes give 43 base64url characters, safe in a cookie without encoding.
- The browser gets the ID, the repository only the hash. Whoever reads the table cannot log in with it. SHA-256 without salt is enough because the ID is 256 random bits; slow hashes (Argon2) are for passwords, which people choose.

## Set, read and clear the cookie

See `api/src/auth/route/sessionCookie.ts`.

- Header: `__Host-session=<43 chars>; Max-Age=7776000; Path=/; HttpOnly; Secure; SameSite=Strict`.
- Pass the same options to `deleteCookie`. With another `path` the browser keeps the original cookie.
- `__Host-` in the name: the browser refuses the cookie without `Secure`, with a `Domain`, or with a path other than `/`. Hono throws in the same cases, also from `deleteCookie`, so a wrong option becomes a 500 and not a bad cookie.
- `maxAge` is in seconds. Hono throws above 400 days.
- `Secure` on `http://localhost`: Chromium keeps the cookie, also with the `__Host-` name. Playwright's WebKit drops every `Secure` cookie there (`docs/tasks/deploy-ready.md`).
- `SameSite=Strict` ignores the port, so `localhost:3000` and `localhost:4000` are the same site. Requests between two origins also need `credentials: "include"` and CORS ([cors.md](cors.md)).
- `setSignedCookie` adds nothing here: a changed ID is an unknown ID.

## `requireAuth` middleware

See `createRequireAuth` in `api/src/auth/route/requireAuth.ts`. Use it inline, so the handler knows the type of `account`: the `/me` route in `api/src/auth/route/sessionRoutes.ts`. Typing details: [middleware.md](middleware.md).

## Refuse a request that is not JSON

`c.req.json()` ignores `Content-Type`, so an HTML form on another site can send JSON as `text/plain`. Login and logout refuse that before they read the body, with `requireJsonContentType` from `api/src/common/http/requireJsonContentType.ts`.

Hono's built-in `csrf()` checks only the three form content types.

## Login route

See the `/login` route in `api/src/auth/route/sessionRoutes.ts`.

Set the cookie only on success. A failed login sends no `Set-Cookie`.

Tests with cookies and a moved clock: [testing.md](testing.md).
