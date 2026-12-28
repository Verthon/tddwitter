# Testing routes with cookies and sessions

Base pattern (setup, `createTestApp`, `rejectWith`): [SKILL.md](../SKILL.md#route-tests). The examples are in `api/src/auth/__tests__/login.acceptance.spec.ts`, called "the login tests" below. It is locked: read it, don't edit it. Test rules: [route.md](../../../../docs/architecture/api/route.md).

## Read `Set-Cookie`

`res.headers.getSetCookie()` returns one string per cookie (Node `Headers`). Don't use `res.headers.get("set-cookie")`: it joins several cookies with `, `. See `parseSetCookies` and AC-LOGIN-01 in the login tests.

Assert no cookie on failure: `expect(res.headers.getSetCookie()).toStrictEqual([])`.

Logout: see `CLEARED_SESSION_COOKIE` and AC-LOGIN-15.

A cleared cookie does not prove a logout. Also send the old cookie again and expect 401.

## Send a cookie

`app.request` has no cookie jar. Carry the cookie from the login response into the next request yourself: `startSession` and `getMe` in the login tests. The app needs the register and the session routes, see [Several sub-apps on one prefix](#several-sub-apps-on-one-prefix).

## Expired sessions

Move the clock with vitest fake timers. Fake only `Date`: the `beforeEach`, `advanceClockBy` and AC-LOGIN-09 in the login tests.

- A check records a use only when the last recorded one is at least 24 hours old, and the 30 days count from the last recorded use. Test "still valid" and "expired" with two sessions, or count from the last recorded use.
- Put `vi.useRealTimers()` in `afterEach`, so a failing assertion doesn't leave the clock faked for the next test.
- Why only `Date`: plain `vi.useFakeTimers()` also fakes `setTimeout`, `setImmediate` and friends. Async `node:crypto` `argon2` still completes, because its callback comes from the libuv thread pool, not a timer. But anything that awaits a timer (a `delay` in a fake, retries with backoff) hangs until the test times out. Verified on vitest 5.0.5: `argon2` passes under both modes, `await new Promise((r) => setTimeout(r, 10))` and `setImmediate` time out under the default. Node 26 ships `Temporal`. Verified on vitest 5.0.5 / Node 26.12.1: `Temporal.Now` follows the fake clock under the default `vi.useFakeTimers()`, but not under `toFake: ["Date"]`, where it returns real time.
- `vi.advanceTimersByTime(ms)` also moves the faked `Date`, but `setSystemTime` reads more plainly when only the clock matters.

## Unauthenticated requests

Test both a missing cookie and a made-up one, and assert the standard body: `expectSignedOut` and the two AC-LOGIN-08 tests in the login tests.

## Several sub-apps on one prefix

When a feature has two route factories mounted under the same prefix in `app.ts` (`app.route("/api/auth", a)` and `app.route("/api/auth", b)`), test them together the same way: `setup` in the login tests.

Both sub-apps answer on their own paths, so a test can create an account through `/register` and log in through `/login` against the same in-memory repository. Verified: the same pair mounted twice under `/api/auth` serves both paths.

## `testClient`

`testClient(app)` from `hono/testing` gives a typed client (`client.thing[":id"].$get({ param: { id: "1" } })`), but only for routes chained onto the `Hono` instance (`new Hono().get(...).post(...)`). This repo's factories register routes as statements, so `testClient` has no route types here. Use `app.request`.
