# Testing routes with cookies and sessions

Base pattern (setup, `createTestApp`, `rejectWith`): [SKILL.md](../SKILL.md#route-tests). Test rules: [route.md](../../../../docs/architecture/api/route.md).

## Read `Set-Cookie`

`res.headers.getSetCookie()` returns one string per cookie (Node `Headers`). Don't use `res.headers.get("set-cookie")`: it joins several cookies with `, `.

```ts
const res = await postJson(app, "/login", { email: "a@example.com", password: "correct-horse-1" });

expect(res.status).toBe(200);
expect(res.headers.getSetCookie()).toStrictEqual([
  expect.stringMatching(
    /^__Host-session=[\w-]{43}; Max-Age=7776000; Path=\/; HttpOnly; Secure; SameSite=Strict$/,
  ),
]);
```

Assert no cookie on failure: `expect(res.headers.getSetCookie()).toStrictEqual([])`.

Logout: `toStrictEqual(["__Host-session=; Max-Age=0; Path=/; HttpOnly; Secure; SameSite=Strict"])`.

A cleared cookie does not prove a logout. Also send the old cookie again and expect 401.

## Send a cookie

`app.request` has no cookie jar. Carry the cookie from the login response into the next request yourself. The app needs the register and the session routes, see [Several sub-apps on one prefix](#several-sub-apps-on-one-prefix):

```ts
const logIn = async (app: Hono) => {
  const credentials = { email: "a@example.com", password: "correct-horse-1" };
  await postJson(app, "/register", credentials);
  const res = await postJson(app, "/login", credentials);
  return res.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
};

const cookie = await logIn(app);
const res = await app.request("/me", { headers: { Cookie: cookie } });
```

## Expired sessions

Move the clock with vitest fake timers. Fake only `Date`:

```ts
vi.useFakeTimers({ toFake: ["Date"] });
vi.setSystemTime(new Date("2026-01-01T12:00:00Z"));
const cookie = await logIn(app);
vi.setSystemTime(Date.now() + (30 * 24 * 60 * 60 + 1) * 1000);
const res = await app.request("/me", { headers: { Cookie: cookie } });
expect(res.status).toBe(401);
```

- A check records a use only when the last recorded one is at least 24 hours old, and the 30 days count from the last recorded use. Test "still valid" and "expired" with two sessions, or count from the last recorded use.
- Put `vi.useRealTimers()` in `afterEach`, so a failing assertion doesn't leave the clock faked for the next test.
- Why only `Date`: plain `vi.useFakeTimers()` also fakes `setTimeout`, `setImmediate` and friends. Async `node:crypto` `argon2` still completes, because its callback comes from the libuv thread pool, not a timer. But anything that awaits a timer (a `delay` in a fake, retries with backoff) hangs until the test times out. Verified on vitest 5.0.5: `argon2` passes under both modes, `await new Promise((r) => setTimeout(r, 10))` and `setImmediate` time out under the default. Node 26 ships `Temporal`. Verified on vitest 5.0.5 / Node 26.12.1: `Temporal.Now` follows the fake clock under the default `vi.useFakeTimers()`, but not under `toFake: ["Date"]`, where it returns real time.
- `vi.advanceTimersByTime(ms)` also moves the faked `Date`, but `setSystemTime` reads more plainly when only the clock matters.

## Unauthenticated requests

Test both a missing cookie and a made-up one, and assert the standard body:

```ts
const missing = await app.request("/me");
const unknown = await app.request("/me", { headers: { Cookie: `__Host-session=${"A".repeat(43)}` } });

expect(missing.status).toBe(401);
expect(await missing.json()).toStrictEqual({ error: { code: "UNAUTHENTICATED", en: "Unauthorized" } });
expect(unknown.status).toBe(401);
```

## Several sub-apps on one prefix

When a feature has two route factories mounted under the same prefix in `app.ts` (`app.route("/api/auth", a)` and `app.route("/api/auth", b)`), test them together the same way:

```ts
const routes = new Hono()
  .route("/", createAuthRoutes(registerService))
  .route("/", createSessionRoutes({ sessionService }));
const app = createTestApp(routes);

await app.request("/register", { method: "POST", /* … */ });
await app.request("/login", { method: "POST", /* … */ });
```

Both sub-apps answer on their own paths, so a test can create an account through `/register` and log in through `/login` against the same in-memory repository. Verified: the same pair mounted twice under `/api/auth` serves both paths.

## `testClient`

`testClient(app)` from `hono/testing` gives a typed client (`client.thing[":id"].$get({ param: { id: "1" } })`), but only for routes chained onto the `Hono` instance (`new Hono().get(...).post(...)`). This repo's factories register routes as statements, so `testClient` has no route types here. Use `app.request`.
