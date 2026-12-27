# Sources

Checked 2026-10-15, sessions on 2026-12-27, against installed `hono@4.11.3` and `@hono/node-server@1.19.6`. When the docs and the installed code differ, the code wins for this repo.

## Official (hono.dev, honojs)

- Routing, grouping, `basePath`, ordering: https://hono.dev/docs/api/routing
- App API, `onError`, `notFound` (top-level only), strict mode: https://hono.dev/docs/api/hono
- `HTTPException`: https://hono.dev/docs/api/exception
- Cookie helper: https://hono.dev/docs/helpers/cookie
- CSRF middleware (form content types only): https://hono.dev/docs/middleware/builtin/csrf
- CORS middleware: https://hono.dev/docs/middleware/builtin/cors
- Factory, `createMiddleware`: https://hono.dev/docs/helpers/factory
- Validation: https://hono.dev/docs/guides/validation
- Testing guide (`app.request`): https://hono.dev/docs/guides/testing
- Testing helper (`testClient`): https://hono.dev/docs/helpers/testing
- RPC (`hc`): https://hono.dev/docs/guides/rpc
- Best practices: https://hono.dev/docs/guides/best-practices
- Node adapter (`serve`, `getConnInfo`): https://github.com/honojs/node-server

## Read from installed source (`api/node_modules/hono/dist`)

- `hono-base.js` `route()`: a sub-app's `onError` is captured when it's mounted.
- `middleware/cors/index.js`: the default `origin` is `*`, even with `credentials: true`.
- `helper/cookie/index.js`, `utils/cookie.js`: `path` defaults to `/`; `deleteCookie` sets `Max-Age=0`.

## Session security

- OWASP ASVS 5.0, chapters V3 (cookies) and V7 (sessions): https://github.com/OWASP/ASVS/tree/v5.0.0

## Browser behavior (MDN)

- `Set-Cookie` (`Secure` on localhost, `SameSite`, `Max-Age`): https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie
- Site definition (the port is ignored): https://developer.mozilla.org/en-US/docs/Glossary/Site
- CORS with credentials (no `*`): https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS

No secondary sources were needed.
