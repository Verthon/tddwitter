# Api contract

Status: locked
## Problem

`pnpm check` passes while the web expects fields the api does not return and calls routes the api does not have (`docs/tasks/test-architecture.md` F1). Api tests run on in-memory fakes and web tests on hand-written MSW fixtures, so nothing ties the two together. Decided in `docs/decision-log.md` D-005 and D-006.

## Solution

- A workspace package, `@tddwitter/contract` (`contract/`), holds one Zod schema per endpoint (request and response) and the endpoint list: name, method, full path, and the `mockFirst` mark. Api and web import it as TypeScript source, with no build step.
- api: the app is built by `createApp(deps)`, so a test can build the same routes as production. Route specs parse real responses through the response schema. The request validation schemas must satisfy the contract request type.
- web: services take their paths from the endpoint list, parse the body with the response schema and return the api type. Mapping to a web or UI shape happens in `select` on the `queryOptions`, never in a service. MSW handlers and fixtures are typed with the contract types, so `tsc` fails when a fixture drifts from the schema.
- `mockFirst: true` marks an endpoint that only MSW serves, or whose api shape the web does not match yet. It is skipped by the api checks. Each mark goes when the endpoint's spec ships.

## Seam

The app from `createApp` with in-memory repositories and the real `passwordHasher`, through `app.request`, on full paths (`/api/auth/login`).

## Commands

### Serve every listed endpoint

Actor: the api · Preconditions: none

- AC-CONTRACT-01: Given the endpoint list, When the app is built, Then every endpoint not marked `mockFirst` has a route with the same method and path.

### Answer in the contract shape

Actor: any client · Preconditions: none

- AC-CONTRACT-02: Given a valid email and password, When `POST /api/auth/register`, Then the body parses with the register response schema.
- AC-CONTRACT-03: Given a registered account, When `POST /api/auth/login` with its credentials, Then the body parses with the login response schema.
- AC-CONTRACT-04: Given a logged-in session, When `GET /api/auth/me`, Then the body parses with the `/me` response schema.
- AC-CONTRACT-05: Given a logged-in session, When `POST /api/auth/logout`, Then 204 and no body (the list gives it no response schema). There is no endpoint to renew a login: the list has no `refresh`, and `POST /api/auth/refresh` gets 404 with the error body.
- AC-CONTRACT-06: Given a wrong password, When `POST /api/auth/login`, Then the body parses with the error body schema.

## Implementation decisions

- Response schemas are plain objects, so the web reads them tolerantly: an unknown field is dropped, not an error (Tolerant Reader; Zalando: clients tolerate unknown fields). The api specs and the MSW mocks check exactness with `contractIssues` (`contract/src/exact.ts`): an extra field fails there, so the api cannot leak a field the contract does not list.
- Request schemas in the contract hold the wire shape only (field names and types). Validation rules and messages stay in the api.
- Endpoint paths are the full same-origin paths, including `/api`. Path parameters use `:name`, filled by `endpointPath(path, params)`.
- Register: the api is the truth, `201 { id, email }`. The web sends `{ email, password }` only.

## Out of scope

- The timeline shape mismatch (timeline spec, `GOAL.md` MVP item 4).
- Making the MSW auth mocks as strict as the api (session-aware `/me`, credential checks).
- Failing when the api mounts a route the list does not have.

## Open questions

- [non-blocking] Whether the web register form keeps its username field. The api has no username, so the web no longer sends it.
