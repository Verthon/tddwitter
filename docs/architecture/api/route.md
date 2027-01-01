# Route

Purpose: check the request shape, translate HTTP to a service call and the `Result` back to HTTP.

## Rules

- `createXRoutes(deps)` builds and returns a `new Hono()`. No module-level wiring, no `@/infra/*` imports. `createApp` in `api/src/app.ts` mounts it under `/api/<feature>`.
- The route checks every rule that needs no data: types, formats, lengths. The schema lives in the api next to its use case, with its limits and messages; the contract holds only the wire shape. Request validation schemas `satisfies z.ZodType<XRequest>` from `@tddwitter/contract/auth` (or the feature's contract file). Route tests parse a success body with the endpoint's `response` schema from `@tddwitter/contract/endpoints`.
- Read the body with `readValidBody(c, schema)` from `@/common/http/readValidBody.js`, never `c.req.json()` directly (it throws on invalid JSON, which would become a 500). It returns the parsed type, or a `MALFORMED_JSON` or `VALIDATION_ERROR` failure whose message is the first broken rule. Pass a failure straight into the route's switch (`body._tag === "Failure" ? body : await service.x(body.value)`) and map both to 400.
- Map each failure `type` to a status code in an exhaustive `switch` with `assertNever` (see [result.md](result.md)). No catch-all 500 branch.
- Don't catch thrown errors in routes. `handleUnexpectedError` (`@/common/http/handleUnexpectedError.js`, registered with `app.onError` in `api/src/app.ts`) logs them and returns a generic 500.
- Error bodies: `errorBody("CODE", "…")` from `@/common/http/errorBody.js`, never built by hand. The codes are listed in `errorCodeSchema` in `@tddwitter/contract/auth`; a new error needs its code there first. Never send raw database messages to the client.
- Route tests: build the app with in-memory repositories, wrap it with `createTestApp(routes)` from `@/common/test-utils/http.js` (same `onError` as production) and call `app.request(path, init)`. They must not import `@/infra/db.js`.
- Test the unexpected path by replacing a port method with `rejectWith(error)` from the same module: expect 500, the generic body, and no leaked message.

## Pattern

```ts
export const createAuthRoutes = ({ registerService, sessionService }: AuthRoutesDeps) => {
  const authRoutes = new Hono();
  authRoutes.post("/register", requireJsonContentType, async (c) => {
    const body = await readValidBody(c, registerSchema);
    const result = body._tag === "Failure" ? body : await registerService.register(body.value);
    if (result._tag === "Failure") { /* switch (error.type) → status incl. MALFORMED_JSON and VALIDATION_ERROR → 400, default: assertNever */ }
    const { id, username, email } = result.value;
    setSessionCookie(c, await sessionService.startSession(id, readSessionCookie(c)));
    return c.json({ id, username, email }, 201);
  });
  return authRoutes;
};
```

Reference: `api/src/auth/route/route.ts`, tests `api/src/auth/route/__tests__/register.spec.ts`, `api/src/timeline/route/__tests__/timeline.spec.ts`.
