# API building blocks

Layout: `api/src/<feature>/` holds one vertical slice. Folders inside it: `<useCase>/` (service + request schema), `repository/`, `route/`, `model/` (pure functions), `config/`. Tests sit in `__tests__/<file>.spec.ts` next to the code.

| If you need… | Read | Key traits |
|---|---|---|
| An operation that can fail | [result.md](result.md) | `Result`, tagged `{ type }` errors |
| Load or save data | [repository.md](repository.md) | explicit port type, SQL + in-memory adapters |
| One use case | [service.md](service.md) | `createXService(deps)`, takes parsed input, ports only |
| An HTTP endpoint | [route.md](route.md) | `createXRoutes(deps)`, checks the request shape, maps failures to status codes |
| A route that needs a logged-in user | [Login](#login) | `createRequireAuth(sessionService)`, inline before the handler |
| Pure domain logic | `api/src/timeline/model/` | plain functions, no I/O |

Wiring happens only in `api/src/index.ts` (composition root); `api/src/app.ts` (`createApp(deps)`) mounts the routes, so tests build the same app. Imports use the `@/` alias and `.js` extensions.

Endpoint shapes live in `@tddwitter/contract` (root `contract/`, D-005): one Zod schema per request and response, and the endpoint list. A new endpoint goes into the list first; `api/src/contract/__tests__/contract.acceptance.spec.ts` fails until every endpoint not marked `mockFirst` is mounted.

## Login

- A login is a row in `sessions`. The browser holds its random ID in one HttpOnly cookie, the database only the hash of the ID. Checked by the locked tests of `docs/specs/login.md`.
- Every route that needs a user goes through `createRequireAuth`, which reads the session and the account on each request. Besides it, only login and register (to replace the old session) and logout (to delete it) read the session cookie. Not checked.
- The words of the old login appear only in history. Checked by `scripts/check-removed-words.mjs`.

Hono how-tos (cookies, sessions, middleware, testing): use the `hono-api` skill.
