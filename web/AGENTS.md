# Twitter clone

The application should look similar and behave similarly to the regular twitter.
Services call the API on relative same-origin paths (`/api/...`); rsbuild dev proxies `/api` to the api, nginx does it in docker compose. MSW mocks back the tests and `pnpm dev:mock`.

### Api contract

Api types come from `@tddwitter/contract` (root `contract/`, decision D-005, `docs/specs/api-contract.md`).

- Services take method and path from `endpoints` (`@tddwitter/contract/endpoints`, path parameters through `endpointPath`), parse the body with the endpoint's `response` schema and return the api type.
- Map api types to web or UI shapes in `select` on the `queryOptions`, never in a service.
- Write every MSW handler with `mockEndpoint(endpoints.x, resolver)` (`src/integrations/mockEndpoint.ts`): `tsc` checks the body against the response schema and the runtime parse fails the test on a mismatch. Lint bans `http` and `HttpResponse` from `msw` and `msw/http` elsewhere. The one exception is `src/test/replyWithUnknownCode.ts`: it sends a code the contract refuses, to test an api newer than the web.
- Fixtures come from Test Data Builders (`src/integrations/mocks/build<Type>.ts`, auth in `src/core/auth/mocks/builders.ts`), with obviously fake defaults (`@example.test`). Never paste real api responses, and no JSON in `mocks/`.
- App code never imports `mocks/`, `mockServer`, `msw` or any `msw/*` entry (lint). `src/index.tsx` loads the mock entry with a dynamic import behind `PUBLIC_MOCK`, which the build forces to `false`; `pnpm build` runs `check:dist` and fails if mock code reaches `dist`. The worker script lives in `public-mock/`, served in dev and tests, never copied on build.
- `pnpm build` runs `check:bundle-deps`, which fails when a package from `devDependencies` is in the bundle. Remove the import, or move the package to `dependencies` if users need it. It reads the source maps and deletes them, so they are not deployed.
- A new endpoint goes into `contract/src/endpoints.ts` first, with `mockFirst: true` until the api serves it in the contract shape.
- Then run `pnpm gen` before writing a new service, query, mutation, hook or handler. It lists the commands, and each one creates the first version in the project patterns. The files are normal code from then on: edit them to fit the task. To change an existing block, edit its files. If `pnpm gen` prints `stop:`, end the task and give the maintainer the line it prints.
- Writing or changing types, props, select mappers, services, handlers or fixtures: use the `type-flow` skill, and log every breach in `docs/logs/type-flow.md`.

### Requests and errors

- Queries, mutations, retry and cache: [docs/architecture/web/data-layer.md](../docs/architecture/web/data-layer.md).
- What the user sees when something fails: [docs/architecture/web/errors.md](../docs/architecture/web/errors.md). Read it before you add a query, a mutation or a form.

## Stack

- React 19
- TypeScript
- Tailwind
- Base UI

### General rules

- never create the index.ts aka barrel files
- use arrow functions for everything
- use the named exports for everything that doesn't need to be lazy loaded
- don't use the React.FC for components
- don't add comments
- for now we support just English language add translations to the `src/FEATURE_NAME/i18n/en.json`
- add any text as translation to corresponding module, e.g if you adding the translation to core add it to core module translations only

### Testing

- for integration tests use always pattern `**/*.browser.spec.ts|tsx`
- for unit test use always the pattern `**/*.unit.spec.ts`
- other names are not picked up by vitest
- `pnpm --filter web lint:fix` (or `pnpm lint:fix` inside `web/`) applies oxlint safe fixes and oxfmt formatting
- Writing or fixing `*.browser.spec.tsx`: use the `web-browser-tests` skill.

### Tailwind

Styling with Tailwind v4 (`className`, `App.css` `@theme`): use the `tailwind-v4` skill.

### Base UI

Using `@base-ui/react` or building a `src/ui` wrapper: use the `base-ui` skill.

## Architecture

We aim for the `vertical slices` with as much anatomy as possible.

### UI

We will have the generic UI not connect with any domain concept in the `src/ui` each new element in there should have its own folder.

Basically we will wrap the `@base-ui/react` in our component wrappers with the tailwind classes to create pseudo design-system like library. Later on it can be extracted to the package depending on the team sizes etc

- each component should be encapsulated and independent
- limit the amount of the props to max 10 to keep API clean (use compound components or simply composition instead)
- for any icons always use the heroicons https://heroicons.com/ we have already their package installed `@heroicons/react`
- **CRUCIAL** do not add className prop to any component
- Map props to complete Tailwind class literals; never interpolate class names.
