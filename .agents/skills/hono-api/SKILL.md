---
name: hono-api
description: Hono 4.13 how-tos for this repo's api. Use when writing or testing anything under api/src/**/route/, middleware, cookies, login sessions, CORS, or the Hono app wiring in api/src/app.ts.
---

# Hono recipes for `api/`

The rules live in `docs/architecture/api/` ([building-blocks](../../../docs/architecture/api/building-blocks.md), [route](../../../docs/architecture/api/route.md), [result](../../../docs/architecture/api/result.md), [service](../../../docs/architecture/api/service.md)). This skill only shows how to do them in Hono 4.13.28. If the two disagree, the docs win; report the conflict.

Everything here was run against the installed `hono@4.13.28` and `@hono/node-server@1.19.20`. Don't add packages for anything below.

## Load on demand

| Writing | Read |
|---|---|
| Login, logout, `/me`, the session cookie, protecting a route, refusing a body that is not JSON | [references/sessions.md](references/sessions.md) |
| A middleware, or `c.set` / `c.get` | [references/middleware.md](references/middleware.md) |
| Route tests with cookies, `Set-Cookie`, session expiry, several sub-apps on one prefix | [references/testing.md](references/testing.md) |
| CORS for the web app | [references/cors.md](references/cors.md) |
| Considering `hc` / RPC types for `web/` | [references/rpc.md](references/rpc.md) |
| Checking where a claim comes from | [references/sources.md](references/sources.md) |

## Route factory

See `createAuthRoutes` in `api/src/auth/route/route.ts`.

Mount it only in `createApp` in `api/src/app.ts`: `app.route(AUTH_MOUNT_PATH, createAuthRoutes(registerService))`. `api/src/index.ts` builds the services and passes them in.

## Reading the request

- Body: `readValidBody(c, schema)` only. It does not look at `Content-Type`. Login and logout check it first: [sessions.md](references/sessions.md#refuse-a-request-that-is-not-json).
- Path params: `c.req.param("publicId")`. Query: `c.req.query("limit")` (one) or `c.req.query()` (all). Values are strings (`c.req.query("limit")` is `string | undefined`). Parse them in the route before calling the service (see `api/src/timeline/route/route.ts`).
- Don't use `validator` from `hono/validator` or `@hono/zod-validator`: the route parses with `readValidBody` ([route.md](../../../docs/architecture/api/route.md)). Also, per the Hono docs, the `json` validator sees `{}` when the request has no `Content-Type: application/json`.
- Status codes: `c.json(body, status)`. Empty response: `c.body(null, 204)`.

## Errors

- Thrown errors reach `handleUnexpectedError` (`app.onError` in `app.ts`, and in `createTestApp`). It returns `HTTPException`s unchanged (status and plain-text message) and turns everything else into the generic 500.
- Don't call `onError` or `notFound` on a feature sub-app. `notFound` only works on the top-level app. A sub-app `onError` registered before `app.route(...)` overrides the global one for that sub-app's routes; registered after, it's silently ignored. Either way it bypasses the shared handler.
- Don't throw `HTTPException` for expected failures. They are `Result` failures mapped in the route's `switch`, with the standard `errorBody(code, text)` body.
- Routing is strict: `GET /api/auth/me/` does not match `/me`.

## Route tests

See `setup` and `post` in `api/src/auth/route/__tests__/register.spec.ts`: in-memory repository, `createTestApp`, `app.request`.

Paths in tests are relative to the sub-app (`/register`, not `/api/auth/register`). For the unexpected path use `rejectWith(new Error("…"))` and spy on `console.error`; see the test "returns a generic 500 without leaking details when the repository throws" in the same file. Cookies: [references/testing.md](references/testing.md).

## `@hono/node-server`

- `serve({ fetch: app.fetch, port }, (info) => …)` in `index.ts` is the only Node-specific code. Tests never start a server; `app.request` runs in-process.
- Client IP: `getConnInfo(c)` from `@hono/node-server/conninfo` (Node only). Under `app.request` it throws, so the route returns 500. Pass it in through deps if a tested route needs it.
