# Sessions and cookies

The Hono mechanics for login with a server session. Limits, status codes and the cookie's exact attributes come from `docs/specs/login.md`; why sessions: D-015 in `docs/decision-log.md`. Everything below uses `hono/cookie`, `hono/factory` and `node:crypto`. No package to add.

## Session ID and its hash

```ts
import { createHash, randomBytes } from "node:crypto";

export const createSessionId = () => randomBytes(32).toString("base64url");

export const hashSessionId = (sessionId: string) =>
  createHash("sha256").update(sessionId).digest("hex");
```

- 32 random bytes give 43 base64url characters, safe in a cookie without encoding.
- The browser gets the ID, the repository only the hash. Whoever reads the table cannot log in with it. SHA-256 without salt is enough because the ID is 256 random bits; slow hashes (Argon2) are for passwords, which people choose.

## Set, read and clear the cookie

```ts in=api/src/auth/route
import type { Context } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";

import { sessionConfig } from "../config/sessionConfig.js";

const cookieOptions = { path: "/", httpOnly: true, secure: true, sameSite: "Strict" } as const;

export const readSessionCookie = (c: Context) => getCookie(c, sessionConfig.cookieName);

export const setSessionCookie = (c: Context, sessionId: string) =>
  setCookie(c, sessionConfig.cookieName, sessionId, { ...cookieOptions, maxAge: sessionConfig.maxAgeSeconds });

export const clearSessionCookie = (c: Context) => {
  deleteCookie(c, sessionConfig.cookieName, cookieOptions);
};
```

- Header: `__Host-session=<43 chars>; Max-Age=7776000; Path=/; HttpOnly; Secure; SameSite=Strict`.
- Pass the same options to `deleteCookie`. With another `path` the browser keeps the original cookie.
- `__Host-` in the name: the browser refuses the cookie without `Secure`, with a `Domain`, or with a path other than `/`. Hono throws in the same cases, also from `deleteCookie`, so a wrong option becomes a 500 and not a bad cookie.
- `maxAge` is in seconds. Hono throws above 400 days.
- `Secure` on `http://localhost`: Chromium keeps the cookie, also with the `__Host-` name. Playwright's WebKit drops every `Secure` cookie there (`docs/tasks/deploy-ready.md`).
- `SameSite=Strict` ignores the port, so `localhost:3000` and `localhost:4000` are the same site. Requests between two origins also need `credentials: "include"` and CORS ([cors.md](cors.md)).
- `setSignedCookie` adds nothing here: a changed ID is an unknown ID.

## `requireAuth` middleware

```ts
import { createMiddleware } from "hono/factory";

import { errorBody } from "@/common/http/errorBody.js";
import type { SessionService } from "../session/sessionService.js";

type AuthEnv = { Variables: { account: { id: number; email: string } } };

export const createRequireAuth = (sessionService: Pick<SessionService, "authenticate">) =>
  createMiddleware<AuthEnv>(async (c, next) => {
    const result = await sessionService.authenticate(readSessionCookie(c));
    if (result._tag === "Failure") {
      return c.json(errorBody("UNAUTHENTICATED", "Unauthorized"), 401);
    }
    c.set("account", result.value);
    await next();
  });
```

Use it inline, so the handler knows the type of `account`: `routes.get("/me", createRequireAuth(sessionService), (c) => c.json(c.get("account")))`. Typing details: [middleware.md](middleware.md).

## Refuse a request that is not JSON

`c.req.json()` ignores `Content-Type`, so an HTML form on another site can send JSON as `text/plain`. Login and logout refuse that before they read the body:

```ts
export const requireJsonContentType = createMiddleware(async (c, next) => {
  const mediaType = c.req.header("Content-Type")?.split(";")[0]?.trim().toLowerCase();
  if (mediaType !== "application/json") {
    return c.json(errorBody("MALFORMED_JSON", "Malformed JSON body"), 400);
  }
  await next();
});
```

Hono's built-in `csrf()` checks only the three form content types.

## Login route

```ts
routes.post("/login", requireJsonContentType, async (c) => {
  const body = await readValidBody(c, loginSchema);
  const result =
    body._tag === "Failure"
      ? body
      : await sessionService.login(body.value, readSessionCookie(c));

  if (result._tag === "Failure") {
    const { error } = result;
    switch (error.type) {
      case "MALFORMED_JSON":
        return c.json(errorBody("MALFORMED_JSON", "Malformed JSON body"), 400);
      case "VALIDATION_ERROR":
        return c.json(errorBody("VALIDATION_FAILED", error.message), 400);
      case "INVALID_CREDENTIALS":
        return c.json(errorBody("INVALID_CREDENTIALS", "Invalid email or password"), 401);
      default:
        return assertNever(error);
    }
  }

  const { account, sessionId } = result.value;
  setSessionCookie(c, sessionId);
  return c.json(account, 200);
});
```

Set the cookie only on success. A failed login sends no `Set-Cookie`.

Tests with cookies and a moved clock: [testing.md](testing.md).
