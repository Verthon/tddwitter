# Decision log

What was decided and why, in order, so the reasoning can be read back later. This is history: the rule that applies now is in `docs/architecture/`, never here.

## Rules

- Append only. Never edit or delete an entry. If a decision changes, add a new entry that names the old one in `Supersedes`. Fixing a typo is fine.
- Add an entry when a backend, web or devops choice had a real alternative. Routine code choices do not count.
- Write the entry in the same branch as the change it explains. That change also writes the rule in its home and removes the old one (`docs/architecture/README.md`).
- If the decision is hard to reverse, also write an ADR in `docs/adr/` and link it.
- Record who decided and what the decision rests on. Mark anything not checked as `Not verified`.

Earlier decisions are not copied here: `arch/adr/`, `docs/adr/`, `docs/tasks/docker.md`.

## Entry shape

```
## D-000. Title
- Date:
- Decided by:
- What:
- Why:
- Rejected:
- Overturn if:
- Learn:
- Not verified:
- Supersedes:
```

Leave out `Not verified` and `Supersedes` when empty. From D-024 on, `scripts/check-docs.mjs` fails on any other missing field.

## Entries

## D-001. Be ready to deploy in one day, without deploying now
- Date: 2026-11-05
- Decided by: maintainer
- What: Do the hard work now, so that going live on cheap hosting takes one working day. Work is in `docs/tasks/deploy-ready.md`.
- Why: The goal is learning backend (`GOAL.md`), and a live app is not needed for that. Preparing for a deploy still teaches what a public app needs.
- Rejected: Go live now, because it adds running cost and real user data with no need for them. Do nothing until a deploy is needed, because the full stack and a real login have never been run (`docs/tasks/docker.md` Next 3), so the time a deploy would take is unknown.
- Overturn if: The app gets real users, or the maintainer wants to learn from running it live.
- Learn: Deployment readiness is something you can test. "We could deploy" means nothing until a deploy has been done once.

## D-002. Plan for Railway with Supabase Free Postgres
- Date: 2026-11-05
- Decided by: agent recommended, maintainer accepted, asking for the easier and cheaper option
- What: The target for a future deploy is the containers on Railway and Postgres on Supabase Free.
- Why: About $5/month at 1k users, with no server, firewall or OS updates to run. The price is from `~/Projects/advisors/free-tier-stack/overview.md`, 2026-10-12.
- Rejected: Railway Postgres, about $8/month, because it is a container and not a managed database, and backups need the Pro plan. One VPS with Compose, because the OS, firewall, backups and rollback are all yours, and its cost was not researched.
- Overturn if: The maintainer wants to learn server operations, which makes the VPS the better choice. Or the rehearsal shows that the api cannot use Supabase well.
- Learn: A managed database means a provider runs it for you. Check what the provider really includes. "Managed" in `docs/tasks/test-architecture.md` probably means something else: a dependency that only your app uses, which is a testing term.
- Not verified: The prices today. Which backups Supabase Free includes. Whether postgres.js on Railway connects to Supabase without problems. That Railway ends TLS and gives secrets as environment variables.

## D-003. Rehearse the deploy once, then delete it
- Date: 2026-11-05
- Decided by: maintainer
- What: Deploy once to real hosting by following `DEPLOY.md`, log in, then delete everything.
- Why: Without a rehearsal, "one day" is a guess and `DEPLOY.md` is an untested document. Expected cost is about one month of Railway, roughly $5.
- Rejected: Only test locally, because a local stack cannot show hosting problems such as TLS to the database, secrets, or the client IP behind a proxy.
- Overturn if: Nothing. If the hosting choice changes, rehearse on the new choice.
- Learn: A plan that was never run is a hypothesis. The same idea applies to backups: an untested restore does not count.

## D-004. Keep backend decisions in one append-only log
- Date: 2026-11-05
- Decided by: maintainer asked for it, agent chose the form
- What: This file. One entry per decision, never edited, with new entries replacing old ones.
- Why: The maintainer wants to read back the what and the why, as with event sourcing. Task files are deleted when finished (`AGENTS.md`), so their reasoning does not stay in the tree.
- Rejected: An ADR for every decision, because the format is too heavy for small choices, so entries would not get written. Git history alone, because commit messages explain one change and do not read as a story.
- Overturn if: The log goes unread, or the entries stop being written.
- Learn: Event sourcing keeps every change as an event, and current state is derived from them. This log borrows only the idea: no rewriting of history. In a database it has real costs, so it is not a default for application data.

## D-005. Check the api and web contract with a shared Zod package and an endpoint list
- Date: 2026-11-06
- Decided by: agent recommended, maintainer accepted
- What: A workspace package holds one Zod schema per endpoint and a list of each endpoint's method and path. Both api and web import it. `pnpm check` fails on a mismatch: api route specs parse real responses through the schema, web types and MSW fixtures come from `z.infer` and are checked by `tsc`, and an api spec fails if a listed endpoint is not mounted. Web services take their paths from the list. This entry decides the mechanism, not which endpoints it covers first.
- Why: `pnpm check` passes while web expects fields the api does not return and calls routes the api does not have. Web tests use MSW and api tests use in-memory fakes, so nothing connects the two. This is F1 in `docs/tasks/test-architecture.md` plus the endpoint list, because schemas alone cannot see a missing route such as likes returning 404. Zod 4.2.1 is already in both packages, and no new CI job is needed.
- Rejected: OpenAPI, because there is no second consumer and it still needs a separate check of web. Hono RPC, because it needs chained routes and does not type MSW handlers (`docs/tasks/agent-skills.md`). Pact, because api and web deploy together. Waiting for the F3 end-to-end tests alone, because they are not built and see only the journeys they run.
- Overturn if: A mobile client, a public API or a second team appears. OpenAPI generated from the code is then the next step.
- Learn: A shared type is a statement, not a check. It proves nothing about what a handler returns until a test parses a real response through the schema. Route specs still run on in-memory fakes, so SQL adapter mistakes stay with step 2 of `docs/tasks/deploy-ready.md`, and wiring stays with F3.
- Not verified: Nothing is built yet. Both Dockerfiles copy only their own folder, so they must change, and the new package has not been tried with `pnpm deploy` or the image builds. The research behind the OpenAPI and Pact rejections (`~/Projects/advisors/research/api-design/raw/2026-11-04-api-design.md` decision 7) is unreviewed, and its Pact point is its own inference.

## D-006. The rehearsal requires a real login and a timeline 200, not a readable timeline
- Date: 2026-11-06
- Decided by: agent recommended, maintainer accepted
- What: The D-003 rehearsal passes with a real login plus `GET /api/timeline` returning 200. It does not require timeline rows with text. `DEPLOY.md` must state that the app is not usable as a product at this point. The D-005 contract check starts with the auth endpoints. The timeline, `/posts` and likes go on the endpoint list marked mock-first, and each loses the mark when its spec ships.
- Why: The rehearsal exists to find hosting problems (D-003), and login already covers database TLS, secrets, cookies and the proxy. The 200 costs one line and shows that a second table was migrated and can be read through the hosted connection. A readable timeline adds almost nothing about hosting and needs posts: the only source is `api/db/seeds/002_posts.sql`, and step 3 of `docs/tasks/deploy-ready.md` takes seeding out of startup. The timeline is MVP item 4 in `GOAL.md`, delivered through a spec.
- Rejected: Login only, because the posts table would never be read through the hosted connection. A readable timeline with a manual `db:seed`, because it adds feature work and shows fake posts that a real deploy would not have. A readable timeline with create post, because it builds MVP items 3 and 4 inside a task that rules out features.
- Overturn if: A real launch is planned. The MVP specs then come before the deploy.
- Learn: "Ready to deploy in one day" here means the hosting is ready, not the product. A smoke test proves only what it touches, so write down what it does not prove. The mock-first mark lets the contract check pass on a known mismatch, but it keeps those mismatches in one visible list.
- Not verified: That `GET /api/timeline` returns 200 on an empty posts table, and on Supabase. The mock-first mark is not designed yet.

## D-007. Run database tests against a throwaway Postgres service
- Date: 2026-11-06
- Decided by: agent, while doing step 2 of `docs/tasks/deploy-ready.md`, following R2 and R3 in `docs/tasks/docker.md`. Not yet reviewed by the maintainer.
- What: A `db-test` compose service under the `test` profile: the same Postgres image as `db`, stored in memory, on port 5434, with fixed non-secret credentials. `pnpm test:db` starts it, drops the schema, applies the migrations with the same command as `api/docker-entrypoint.sh`, and runs `*.db.spec.ts`. A `test-db` job in `.github/workflows/check.yml` runs it. `pnpm check` excludes these specs and stays free of Docker.
- Why: R3 asks for a database that is never the dev one. A second database on the `db` service would need the credentials in `secrets/`, which agents must not read and CI does not have. A separate service needs no secrets, and the address in `api/src/common/test-utils/testDb.ts` is hardcoded, so the tests cannot reach dev data.
- Rejected: A second database on the `db` service, for the reason above. Testcontainers, because it adds a dependency and compose already runs Postgres. A GitHub Actions `services:` block, because CI and local runs would then start the database in different ways.
- Overturn if: The test database has to match the hosted version, such as Supabase's Postgres, more closely than one shared image can.
- Learn: A test database can be disposable. Dropping the schema and migrating from zero on each run also tests that the migrations apply from zero.
- Not verified: The `test-db` job has not run in CI. Starting `db-test` with no `secrets/` folder was checked locally with a copy of the compose file.

## D-008. Store posts.created_at in milliseconds
- Date: 2026-11-06
- Decided by: agent, because the bug failed the new test in step 2 of `docs/tasks/deploy-ready.md`. Not yet reviewed by the maintainer.
- What: A migration changes `posts.created_at` to `TIMESTAMPTZ(3)`.
- Why: The timeline cursor carries milliseconds, while the column stored microseconds. A post in the same millisecond as the cursor row, but later within it, compared as newer than the cursor and never appeared on the next page, with no error. This is the "possible pagination drift" in `docs/tasks/test-architecture.md`. A test showed it: with the column unchanged, reading three such posts one page at a time returned only the first. It needs two posts in one millisecond with a page boundary between them, or a batch insert that gives many rows one timestamp.
- Rejected: `date_trunc('milliseconds', created_at)` in the query, because that function is not immutable for `timestamptz`, so the expression could never be indexed. A microsecond cursor, because JavaScript dates hold only milliseconds, so the cursor format and the types would have to change.
- Overturn if: Something needs ordering finer than one millisecond. Posts in the same millisecond now sort by `public_id`, not by the true order they were created.
- Learn: A cursor must have the same precision as the column it pages over. Fakes hide this, because the in-memory repository holds JavaScript numbers. postgres.js also passes a `timestamptz` parameter through `Date`, which cuts it to milliseconds, so a test must cast through text to create microseconds.
- Not verified: The migration has not run on Supabase, or on a database with real rows.

## D-009. Take the pagination fix out of the database test work
- Date: 2026-11-07
- Decided by: maintainer, choosing the agent's recommendation.
- What: PR #2 drops the `TIMESTAMPTZ(3)` migration and the microsecond test. `posts.created_at` stays in microseconds, so the known pagination bug stays until the timeline spec ships. The bugs are listed in `docs/tasks/timeline-pagination.md`. The migration step in `pnpm test:db` now gets a clean environment with one complete `DATABASE_URL`.
- Why: The PR is about test setup, and the ordering choice is a separate decision: `ORDER BY id DESC` with an opaque cursor may remove the problem without a migration. Nothing is deployed and only seed data exists, and create post does not exist yet, so the bug has no real data to lose. The clean environment corrects D-007, which said the hardcoded address meant the tests cannot reach dev data. That was true for the client but not for the migration step: it kept `process.env`, and node-pg-migrate reads `DATABASE_URL` before `PG*`, so an inherited value could have migrated another database. CodeRabbit found this.
- Rejected: Fixing pagination in PR #2, because the PR would grow and the ordering decision would be made under a test setup change. A `SELECT current_database()` check, because the client connects to a hardcoded database name, so the check could only ever return that name.
- Overturn if: Create post ships before the timeline spec. The bug can then lose real posts, and changing the column has to handle existing rows.
- Learn: D-008's reason for rejecting `date_trunc` was wrong and came from memory: only the 2-argument form is not immutable, and `date_trunc('milliseconds', created_at, 'UTC')` can be indexed. Passing `...process.env` to a child process also passes every variable you did not think about, and tools disagree on which variable wins.
- Not verified: The `date_trunc` form comes from research that was not run or reviewed (`~/Projects/advisors/databases/research/overview.md`).
- Supersedes: D-008. Corrects the reason in D-007.

## D-010. Ship the contract package as TypeScript source on zod/mini
- Date: 2026-12-17
- Decided by: agent, while building F1 (D-005). Not yet reviewed by the maintainer.
- What: `@tddwitter/contract` (`contract/`) has no build step: its `exports` point at `src/*.ts`, and api (tsx, vitest, tsc) and web (rsbuild, vitest, tsc) compile it as their own source. Schemas use `zod/mini`. Paths in the endpoint list are full same-origin paths (`/api/auth/login`). The api routes are mounted in `createApp` (`api/src/app.ts`), so the contract spec checks the same app that `index.ts` serves. Both Dockerfiles copy `contract/` and install with `--filter <app>...`.
- Why: A build step means a stale `dist` whenever someone forgets to rebuild, and both consumers already compile TypeScript. `pnpm deploy` copies the package into the api image, and tsx compiles it there. `zod/mini` keeps the web bundle smaller than classic `zod` (688 kB against 782 kB total in one local build) and still has `parse` and `safeParse` for the api. Full paths are what the browser requests and what Hono lists in `app.routes`, so neither side has to join a prefix.
- Rejected: A built package with `.d.ts`, for the stale-build reason. Classic `zod` in the contract, for the bundle size. Paths relative to `/api`, because every caller would join the prefix again.
- Overturn if: A consumer appears that cannot compile TypeScript from `node_modules`, or the package grows enough that compiling it twice slows `pnpm check`.
- Learn: With `injectWorkspacePackages: true` the package was still linked into `api/node_modules` and `web/node_modules` (a symlink, not a copy), so edits show up without a reinstall. `pnpm deploy` copies it into the image.
- Not verified: The bundle numbers come from one build each, not compared with the build before F1.

## D-011. Keep mocks out of the web build by build config, not by env files
- Date: 2026-12-17
- Decided by: agent, while moving MSW behind a dynamic import and the `mockEndpoint` factory. Not yet reviewed by the maintainer.
- What: `rsbuild build` defines `import.meta.env.PUBLIC_MOCK` as `"false"` whatever the env says. `src/index.tsx` imports the mock entry inside `if (PUBLIC_MOCK === 'true') { … }`, not after an early return. The MSW worker script moved to `web/public-mock/` (`msw.workerDirectory`), which rsbuild serves in dev with `copyOnBuild: false` and vitest serves as its `publicDir`. `pnpm build` runs `check:dist`, so CI, the Dockerfile and local builds all run it. A contract break in a mock is thrown in the handler and rethrown in `afterEach`.
- Why: `web/.env.example` and `.env.local` set `PUBLIC_MOCK=true`, and rsbuild loads `.env.local` on build, so a local build inlined `"true"` and shipped the mocks. With the early-return shape from the MSW docs, rspack still emitted the mock chunk (setupWorker, fixtures) into `dist`, unloaded but shipped; only a constant `if` branch drops it. MSW turns a resolver exception into a 500 response, which a test expecting an error state would pass on, so the violation is collected and rethrown. The web bundle went from 688 kB to 451 kB.
- Rejected: Excluding only `mockServiceWorker.js` from `public/`, because rsbuild copies the public folder whole with no filter. `copyOnBuild: false` on `public/`, because real static assets would then stop shipping. A separate CI step for `check:dist`, because chaining it into `build` also covers the Docker image.
- Overturn if: A deliberate mock build is needed (a demo deploy). It then needs its own build mode and must not go through the production image.
- Learn: Guarding a dynamic import with an env check is not enough: the bundler emits the chunk unless the branch is constant and the import sits inside it. Check the output, not the source.
- Not verified: `dev:mock` was checked only by fetching `/mockServiceWorker.js` from the dev server, not by opening the app in a browser.

## D-012. Derive web types from the contract schema and the select mapper, and enforce layer imports with dependency-cruiser
- Date: 2026-12-17
- Decided by: maintainer decided the rules; agent implemented them.
- What: In `web/`, the contract schema is the only hand-written api shape (`z.infer`/`z.input`). The FE model is `ReturnType<typeof toX>` of the select mapper, never declared separately. Slice components take data props from the model with `Pick`, with one level of derivation; callbacks and UI flags may be declared. `src/ui` declares its own props and imports no slice or contract code. Built-in `Omit` is banned for `StrictOmit` (`src/types/utilityTypes.ts`). `isolatedDeclarations`, `explicit-function-return-type` and `explicit-module-boundary-types` stay off in web. dependency-cruiser 18.9.1 (`web/.dependency-cruiser.cjs`, `pnpm check:deps`, part of `pnpm check`) checks three rules: contract imports only from services, queries, mocks, tests and test setup; `src/ui` imports no slice; slices import each other only through `<slice>/public/`. oxlint `typescript/no-restricted-types` bans `Omit`. The rest is a repo skill (`.agents/skills/type-flow`) and a breach log (`docs/logs/type-flow.md`). Existing slice-boundary breaches are a dependency-cruiser baseline (`web/.dependency-cruiser-known-violations.json`, 8 entries), each listed in the log.
- Why: Agents declare a new type for each layer (`TimelineItem`, `UserResponse`, `UseUserReturn`), and the copies drift from the api. One source and inferred types make a contract change surface in `tsc` at every use. Built-in `Omit` is `Omit<T, K extends keyof any>`, so a typo in a key compiles; the TypeScript team declined a stricter built-in and told projects to write their own (TypeScript issue #30825). `src/ui` stays decoupled because the UI component and the data change for different reasons (Matt Pocock, "Deriving vs Decoupling", totaltypescript.com). Annotation rules would force a hand-written return type on every mapper, which brings back the declared model. Research: `~/Projects/advisors/type-safety/research/raw/2026-12-17-type-flow-enforcement.md`.
- Rejected: Layer boundaries in oxlint `no-restricted-imports` with per-folder overrides, because the slice rule needs "any slice except your own and `public/`", which needs capture groups that oxlint patterns do not have; oxlint keeps the mock bans from D-011, so no rule is enforced twice. `eslint-plugin-boundaries` and `import/no-restricted-paths`, because oxlint does not run them. A lint rule for derivation depth or duplicate shapes, because none exists (the one depth plugin does not count generic arguments, per the research); these stay review items in the log.
- Overturn if: The log shows many justified rule 3 exceptions in slices (props that are not model data), or the derivation-depth and duplicate-shape breaches dominate the log and a tool appears for them.
- Learn: dependency-cruiser cannot use TypeScript 7.0 (its native compiler has no JS API; 7.1 or later is supported), so it parses with `@swc/core` (`parser: 'swc'`), which still reports `import type` as `type-only`. Setting `tsPreCompilationDeps` would ask for the TypeScript compiler and print a warning, so it is left out. `@swc/core` is listed in `allowBuilds` as `false`: its install script only checks that the native binary loads and installs `@swc/wasm` if not; the binary comes from its platform optional dependency.
- Decided later the same day (maintainer): `src/core` is the platform layer, not a slice. Every slice may import it; `core` imports no slice (dependency-cruiser `core-not-to-slices`). Why: Khononov, coupling to shared knowledge is balanced by its low volatility (Shell, scroll, dateService rarely change). In a multi-app setup `core` would be a platform package; here one consumer does not pay for a package. Known compromise: `core/auth` is a feature living in the platform; it moves to its own slice if auth grows. This cleared 7 of the 8 baseline entries.
- Revisit when: TypeScript 7.1 is stable. Then drop `parser: 'swc'` and `@swc/core` (the 7.1 beta was rejected on 2026-12-17: it would put tsc, the editor and CI on a beta for one lint tool's parser, and no rule needs `tsPreCompilationDeps`).
- Not verified: Composer, engagement, timeline and `currentUser` keep hand-written api types until their contract schemas exist (logged as exceptions).

## D-013. The web reads api responses tolerantly; api specs and mocks check them exactly
- Date: 2026-12-17
- Decided by: maintainer, from the expert positions below
- What: Contract response schemas are plain `z.object`, so a web service parse drops an unknown field instead of failing. Exactness moves to `contractIssues(schema, value)` in `contract/src/exact.ts`: it parses, then lists every key the schema dropped, at any depth. The api contract spec, `register.spec.ts` and `mockEndpoint` use it, so an api response or a mock with a field the contract does not list still fails `pnpm check`. Requests stay as they are.
- Why: With strict schemas on the web, adding a field to the api throws in every open old bundle, and `/me` failing logs the user out. Zalando's RESTful API guidelines require clients to tolerate unknown fields and count adding a field as a compatible change; Fowler's Tolerant Reader says a consumer reads only the fields it needs. Zod 4 `z.object` strips unknown keys by default, which is the tolerant reader. Sources as entries: `~/Projects/advisors/api-design/entries/clients-tolerate-unknown-fields.md`, `tolerant-reader.md`, `two-ways-to-change-without-breaking.md`, `zod-object-strips-unknown-keys.md` (admitted, not reviewed).
- Rejected: Strict schemas everywhere (D-010 as built), because it breaks compatible changes. Two schema sets, strict and loose, because every endpoint would be written twice. `z.strictObject(schema.shape)` in tests, because it is strict only at the top level.
- Overturn if: A field must never reach the web even when the api adds it by mistake. The exact check in the api specs already covers this before merge.
- Learn: Strict and tolerant are two jobs. The producer's own tests prove it sends exactly the contract; the consumer reads what it needs and ignores the rest.

## D-014. Move web mocks to MSW 3 and guard only HTTP frames
- Date: 2026-12-17
- Decided by: agent, during the MSW 2.12.4 to 3.0.11 upgrade. Not yet reviewed by the maintainer.
- What: `msw` is pinned at 3.0.11 and the worker script in `web/public-mock/` is regenerated. `onUnhandledRequest` became `onUnhandledFrame({ frame, defaults })`. The test setup and `dev:mock` act only on `HttpNetworkFrame` (`msw/experimental`): a non-asset HTTP request is recorded and fails the test (tests) or warns (`dev:mock`); any other frame, such as a WebSocket, passes untouched. Handler code imports from `msw/http` and `msw/utils/*`. The D-011 lint bans also cover every `msw/*` entry in app code and `http`/`HttpResponse` from `msw/http` in tests.
- Why: MSW 3 renames the option and sends WebSocket connections through it too (mswjs.io migration guide 2.x to 3.x, v3.0.0 release notes). MSW 2 never intercepted a WebSocket without a `ws` handler, the app opens none, and the dev and test servers use WebSockets for HMR and test RPC, so passing non-HTTP frames keeps the 2.x behaviour. The new subpath entries would slip past the exact-name lint bans.
- Rejected: Failing on every unhandled frame, because it would hit tooling WebSockets the app does not own. Keeping root `msw` imports, which 3.0.11 still exports, because the migration guide moves them to subpaths. `pnpm dedupe`, which would drop the `msw@2.12.4` optional peer that api's vitest still resolves, because it also moves unrelated packages (`postcss`, `acorn`, `@types/node`).
- Overturn if: The app opens a WebSocket. Then unhandled WebSocket frames must fail tests too.
- Learn: Under 3.0.11, `defaults.error()` only logs; the unhandled request still got a 404 from the test server, so the `afterEach` throw is still what fails the test.
- Not verified: `dev:mock` was checked only by fetching `/mockServiceWorker.js` (200, version 3.0.11), not by opening the app in a browser.

## D-015. Use server sessions for login instead of JWT with refresh tokens
- Date: 2026-12-27
- Decided by: agent recommended, maintainer accepted. The maintainer still sees JWT as the usual default.
- What: Login creates a long random session ID. The browser gets it in an `HttpOnly`, `Secure`, `SameSite=Strict` cookie, and Postgres stores only its hash. Every request that needs a user looks the session up. Logout deletes the row. A session ends after a time without use and after a fixed maximum that activity does not extend. Not built yet: the code and `docs/specs/login.md` still use JWT with refresh tokens.
- Why: One api issues and checks the login, and it already has the database. With JWT a logged-out access token works for up to 15 minutes, and the web still needs token renewal that is safe across tabs. Sessions remove both. The lookup is not the limit: about 30,000 checks per second on 2 CPUs with 1 million sessions, against about 3,000 timeline reads (`~/Projects/advisors/security/research/raw/2026-12-27-session-lookup-measured.md`). OWASP ASVS 5.0 7.4.1 requires that a session cannot be used after logout.
- Rejected: Keep JWT with refresh tokens, which works today and is a pattern met in larger systems, because its gain comes when several systems check the login. An auth library, the better choice for a normal product, because the goal here is learning backend. A hosted provider, for the same reason.
- Overturn if: A second service or another client must check the login without calling this api. Or a load test of the whole app shows the session lookup as the limit.
- Learn: Ask who has to check the login, not how many users there are.
- Not verified: The measurement ran on one laptop with all data in memory and single queries. The time without use and the fixed maximum are not chosen (FR-24).
- Supersedes: The JWT choice in `arch/adr/auth.md` and the token parts of `docs/specs/login.md`. No earlier D entry.

## D-016. Give every technical rule one home
- Date: 2026-12-27
- Decided by: maintainer, from an agent's review of this repo
- What: The rule that applies now is written once, in `docs/architecture/` or a package `AGENTS.md`. Other files link to it. This log keeps only the reasons. A decision is done when the old text is gone and the rule names its check or says "not checked". Steps: `docs/architecture/README.md`.
- Why: The review found 18 conflicts between documents. In 11 a change had updated one copy and missed the others. Decisions 1 to 9 were only in a task file that implementers are told not to read, so an agent wrote that the web has no error standard ten days after one was decided. Facts with one home and a check (contract types, locked tests, import rules) had not drifted.
- Rejected: A stricter format for the same number of files, because a well-formed copy still goes stale. An agent that reviews documents as a blocking check, because in one study about half of the contradictions it reported were real (`~/Projects/advisors/requirements/research/raw/2026-12-26-first-run.md`, unreviewed).
- Overturn if: Slice 1 moves login to sessions under this rule and current documents still describe JWT.
- Not verified: No source found measures this for a repo like ours. Slice 1 is the trial.

D-017 to D-021 were decided 2026-12-16 to 2026-12-23 and copied here on 2026-12-27 from `docs/tasks/building-blocks-generator.md` (decisions 1 to 9). The full text is in its git history.

## D-017. One data layer for the web: ofetch, one file per endpoint, one retry rule
- Date: 2026-12-16; one file per endpoint 2026-12-23
- Decided by: maintainer
- What: `docs/architecture/web/data-layer.md` (old decisions 1 to 5).
- Why: Plain `fetch` resolves on a 404 or 500, so every service had its own check and threw a bare string. Three retry styles made `/post/99999` retry a 404 three times (QA bug 4), and creating a post did not refresh the timeline (QA bug 1). Retry is a correctness rule, the same for every request; how long data stays fresh depends on the data. One file per endpoint lets `pnpm gen` create files without inserting into one an agent has edited.
- Rejected: One queries object per slice (chosen 2026-12-16, replaced 2026-12-23). Invalidation through mutation `meta` and a global `MutationCache`, because the dependency hides in a key array. Merging composer into timeline, because likes would meet the same problem. `ofetch`'s own retry, because React Query retries too.
- Sources: https://github.com/unjs/ofetch, https://tkdodo.eu/blog/effective-react-query-keys, https://tkdodo.eu/blog/the-query-options-api, https://tkdodo.eu/blog/mastering-mutations-in-react-query

## D-018. One way to show a failure in the web
- Date: 2026-12-17
- Decided by: maintainer
- What: `docs/architecture/web/errors.md` (old decision 6). Only the ban on `onError` was built, on 2026-12-18.
- Why: There were five ways to show an error, down to showing nothing. A server failure is reported once from one place, and the user keeps what is already on screen or typed.
- Rejected: Error handling in each hook, because one failed request then shows several toasts. A toast for a failed mutation, which was the first proposal.
- Learn: Build the replacement together with the ban. The ban alone left register, publish and like failing silently.
- Sources: TkDodo, "React Query Error Handling"; Sentry on error boundaries that are too fine-grained; Kent C. Dodds on one error path; Shopify Polaris on error toasts. Advisors: `error-handling/tkdodo-server-errors-to-boundary-4xx-local`, `tkdodo-report-once-from-global-handler`, `error-boundary-too-fine-grained`, `one-error-path-through-boundary` (admitted).

## D-019. The route checks the request, the service checks rules that need data
- Date: 2026-12-17; where length and format rules live, 2026-12-27
- Decided by: maintainer
- What: `docs/architecture/api/route.md` and `service.md` (old decision 7). Rules such as password length live in an api schema that the route runs. The contract keeps the wire shape only.
- Why: The service gets data that is already valid, so its types say what it can rely on. Rules such as "email taken" need the database and return a `Result`.
- Rejected: Hono's `zValidator` or `defineHandler`, so Hono code stays in the routes. Validation inside the service (Wlaschin, Graça).
- Learn: The docs said the opposite for ten days, because the decision was not written where agents read.
- Sources: King, "Parse, don't validate"; Seemann, "Validation and business rules"; Bogard, "Domain command patterns: validation"; Khorikov, "Always-valid domain model". Research: `~/Projects/advisors/api-design/research/raw/2026-12-17-validation-layer.md` (unreviewed).

## D-020. Test the api on in-memory repositories, with one shared suite per repository
- Date: 2026-12-17
- Decided by: maintainer
- What: `docs/architecture/testing.md` rules 1 and 2, `docs/architecture/api/repository.md` (old decision 8). The shared suite is not built.
- Why: Tests stay fast, and the shared suite shows when a fake behaves unlike Postgres. D-009 shows that risk.
- Rejected: Running the acceptance tests on real Postgres, which `docs/tasks/test-architecture.md` proposed earlier. Against this decision: Khorikov (repository interfaces are a smell), DHH, Bogard.
- Sources: Cockburn (isolated mode); Cosmic Python (fake repository); Software Engineering at Google (the owner of the real implementation maintains the fake). Advisors: `api-design/ports-and-adapters-isolated-mode`, `databases/cosmic-python-fake-repository`, `databases/fake-owned-by-real-implementation-team`, `databases/khorikov-repository-interfaces-smell` (admitted).

## D-021. Keep web tests next to the code, with success as the default mock
- Date: 2026-12-17
- Decided by: not recorded
- What: `docs/architecture/testing.md` rules 3 to 5 (old decision 9).
- Why: A test is found with its code, and each test shows the failure it needs.
- Sources: Kent C. Dodds, "Colocation"; FSD discussion #435; MSW docs on default handlers and `resetHandlers`. Research: `~/Projects/advisors/testing/research/raw/2026-12-17-test-placement-msw-overrides.md` (unreviewed).

## D-022. The maintainer agrees to the behaviour, agents do the rest
- Date: 2026-12-27
- Decided by: maintainer
- What: `docs/specs/README.md`, "Workflow". The maintainer no longer reviews tests, sets locks or runs commands. A separate agent writes the code and cannot change the tests, and CI refuses a locked test that changes after the code started.
- Why: Slice 1 had too many hand-offs: lock, push and settings each went back to the maintainer, who could not judge a lock anyway. What they can judge is the behaviour. The lock was also weak as a human gate, because nothing proved who set it. Splitting the writer of the tests from the writer of the code, plus a check on commit order, protects the tests without a person.
- Rejected: The maintainer sets every lock (rule until today). The order check inside `pnpm check`: there it would refuse the push, so it could not be shown to work in CI, and CI is the only place an agent cannot skip.
- Overturn if: A merged slice does something the plain lines did not say. Or an agent rewrites a branch to hide a changed test: then CI has to compare with the pushed history.
- Not verified: The effect on this repo. In studies, read-only tests stop test edits but not special cases in the code, and the sentence "Do not special-case tests to make them pass" cut those from 22 to 1 of 60 tasks for Sonnet 5.5 (ImpossibleBench and Truthgate, in `~/Projects/ai-guru/sdd/research/R85-proof-gaps-in-specs-and-tests.md`).

## D-023. A failed first load always offers another try
- Date: 2026-12-27
- Decided by: maintainer agreed to the behaviour, agent chose the technique
- What: `docs/architecture/web/errors.md`, rules 1 to 8. Changes D-018: a 4xx on a first load now also goes to the page's boundary. Only a missing thing (404 on its own page) is shown in place without another try. Settles where a failed like shows its message (next to the heart) and how a code becomes text (one map in the web).
- Why: The reader cannot tell a 400 from a 500, and both need the same way out. Queries that only add detail must not take a page down: ten failed like counts would have replaced a readable timeline.
- Rejected: 4xx handled locally in each component (TkDodo's advice, D-018), because it needs an own error state per screen and the timeline's one had lost its button. A toast for a failed like, because it does not say which post failed.
- Overturn if: A page gets a 4xx where trying again makes no sense, such as "not allowed".

## D-024. Skills link to real code and keep an example only when no code shows it
- Date: 2026-12-27
- Decided by: maintainer agreed, agent proposed
- What: `docs/architecture/agent-context.md`. 39 of the 56 `ts` and `tsx` examples in the skills are gone, and `scripts/check-docs.mjs` fails on a path in a skill that does not exist.
- Why: The examples were copies of code that `pnpm gen` writes or that is already in the repo. A copy goes stale when the code changes, and an agent then follows the old version. Real code is type-checked, linted and tested. The skills keep what code cannot say: traps, verified behaviour and sources.
- Rejected: Keep every example and only type-check it with `scripts/check-recipes.mjs`, because an example can compile and still show an old rule: the login error example in the `base-ui` skill did. Remove every example, because dialog, menu and CORS have no real code yet.
- Overturn if: Agents open many files to find what one short example showed, or copy a wrong part of a linked file.
- Learn: Before a skill gets an example, ask whether the generator or a real file already shows it. Two of the kept examples passed the type check and failed when run.

## D-025. A smoke test over HTTP proves that the assembled app can log a user in
- Date: 2026-12-28
- Decided by: maintainer chose to run a real login before slice 2, agent chose the technique
- What: `docs/architecture/testing.md`, rule 8. `pnpm smoke` builds the real images, starts them on an empty database and registers, logs in and logs out through the web server. The api restarts between login and `/me`, because the first version stayed green with in-memory sessions in `index.ts`.
- Why: `pnpm check` uses in-memory repositories and `pnpm test:db` only the SQL adapters. Nothing ran `api/src/index.ts`, the Dockerfiles, the migrations at startup or the nginx proxy together.
- Rejected: The same login in a real browser, because it needs Playwright and adds only the web form, which browser tests already cover on mocks. It stays a gap: nothing proves the real page against the real api. Running it inside `pnpm check`, because the git hooks must not need Docker.
- Overturn if: A bug reaches `main` that only a browser against the real api would show.
- Learn: Tests of each part do not prove that the parts are connected. One short pass through everything does, and it should stay short.

## D-026. Registration: 15 characters, "email taken" is shown, the database decides who gets a name
- Date: 2026-12-28
- Decided by: maintainer agreed to the behaviour, agent chose the technique
- What: `docs/requirements/register.md` (FR-03 to FR-06, FR-21 to FR-23) and `docs/architecture/api/service.md`. A new password has at least 15 characters and no rule about kinds of characters. The form says when an email is taken. Usernames and emails are kept as typed and compared in lower case by unique indexes.
- Why: The password is the only login factor, and NIST asks for 15 characters then. Hiding a taken email only works when the address is verified first, and the app cannot send email yet. A lookup before the insert lets two visitors take one name at the same moment; a unique index cannot.
- Rejected: 12 characters (rule until today) and 8 (the ASVS minimum). The same answer for a taken and a free email, because without email the visitor could not find out why nothing happened. Storing emails in lower case, because it loses what the user typed. The `citext` type, because an index on `lower()` needs no extension.
- Overturn if: Strangers can register. Then the email is verified before the account is used, and the "email taken" message goes.
- Learn: not recorded
- Sources: Advisors: `security/single-factor-password-15-characters`, `security/no-password-composition-rules`, `security/email-verified-before-account-use`, `databases/serializable-unique-violation-after-check` (admitted).

## D-027. The build fails when a devDependency is in the web bundle
- Date: 2026-12-29
- Decided by: maintainer asked for the check, agent chose the technique
- What: `web/scripts/check-bundle-deps.mjs` runs inside `pnpm build`. It reads package names from hidden source maps, fails on a name from `devDependencies` and deletes the maps. A package that is not in `web/package.json` is printed only.
- Why: Imports decide what ships, not the label. `check:dist` finds only known MSW strings. The first run found 21 packages and no devDependency, so the check can fail from day one without a list of exceptions.
- Rejected: Rspack stats, because by default they leave out the module list and a check would pass without seeing anything. A dependency-cruiser rule on imports, because it reads the source and not the result. Failing on indirect packages too, because compiler helpers may ship on purpose.
- Overturn if: The build adds a devDependency on purpose, such as a runtime helper. Then the check needs a short list of allowed names.
- Learn: A clean list does not prove that a build tool did no harm: it can change the output without being in it. Packages behind generated CSS are not listed either.

## D-028. Login, register and logout empty the web's cache, and the login answer says who is logged in
- Date: 2026-12-31
- Decided by: maintainer agreed to the behaviour, agent chose the technique
- What: `docs/architecture/web/data-layer.md`, rule 8, and `docs/specs/signed-in.md`. The answers of register, login and `/me` carry the username.
- Why: After a login over another account the web asked `/me` again and kept the old account on screen when that request failed. The login answer already names the account, so there is nothing to ask. Likes are cached per post, not per account, so they have to go too.
- Rejected: Put the account id into every query key, because each new query would have to remember it. Reload the page after logout, because it hides the problem and is slow. Send a visitor back to the page they came from, because the maintainer chose the home page.
- Overturn if: Dropping the public timeline at each login is visibly slow.
- Learn: Hiding a button or redirecting is a help for the visitor. Only the api can refuse, and it does not yet: likes and posts are still mocks.
- Sources: No advisor card covers logout or client caches (searched every INDEX.md on 2026-12-31).

## D-029. An action without a connection fails at once and is not sent later
- Date: 2027-01-01
- Decided by: maintainer agreed to the behaviour, agent chose the technique
- What: `docs/architecture/web/data-layer.md`, rule 9. Mutations get `networkMode: 'always'` as one default, and a like no longer waits for `/me` while the browser is offline.
- Why: React Query pauses a mutation while the browser is offline. The user saw nothing, and the login or like ran by itself after reconnecting. CodeRabbit found it for logout on PR #21, and every other mutation had the same problem.
- Rejected: Keep the action and send it after reconnecting, which web.dev prefers, because the app is not offline-first and the api may still refuse it. Set the option in each mutation, as logout did, because the next one would forget it. `always` for queries too, because it turns `refetchOnReconnect` off.
- Overturn if: The app becomes offline-first.
- Learn: The TanStack docs describe `always` mainly for work that needs no network. Here it is used so that the failed request itself reports the lost connection.
- Not verified: A real lost connection. The tests simulate it with `onlineManager` and a failing mock.
- Sources: Nielsen, [ten usability heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/), number 1. [web.dev, offline UX](https://web.dev/articles/offline-ux-design-guidelines). Advisors: `state-management/offline-work-is-a-fact-accept-it` (accepted).

## D-030. A script opens the PR and requests the review
- Date: 2027-01-01
- Decided by: maintainer agreed to the plan, agent chose the technique
- What: `AGENTS.md`. `pnpm pr:open` runs `gh pr create` and comments `@coderabbitai review`. A hook blocks a bare `gh pr create` for agents and names the script.
- Why: The repo gets no automatic CodeRabbit reviews. The request was a written step, and PR #21 waited until someone noticed that nobody had made it.
- Rejected: A GitHub Action that comments, because other projects report that CodeRabbit ignores `github-actions[bot]`; its docs do not say. Blocking the merge on a missing review, because the review is advisory, and CodeRabbit's check said `skipped` on the reviewed PR #21.
- Overturn if: CodeRabbit reviews every PR of this repo by itself.
- Learn: A passing CodeRabbit check does not prove that a review happened: a rate-limited review passes too.

## D-031. Every browser test checks that keyboard focus stays visible
- Date: 2027-01-01
- Decided by: maintainer agreed to the plan, agent chose the technique
- What: `docs/architecture/testing.md`, rule 9. After each browser test the setup focuses every focusable element and fails the test when one of them cannot be seen.
- Why: The closed mobile menu on PR #21 was off the screen but still took keyboard focus. Lint, types and 259 web tests missed it. A check in the setup covers each page a test renders, without anyone remembering it.
- Rejected: axe-core, because it gave the same result with and without `inert` on that menu. A lint rule for off-screen classes, because it guesses from class names. Focusing and then checking only the viewport, because it gave 17 false failures: WebKit scrolls later, and Base UI has its own focus guards.
- Overturn if: The guard gives false failures that need a list of exceptions, or axe-core finds this mistake.
- Learn: Moving an element off the screen hides it from the eye only. `inert` also takes it away from the keyboard and from screen readers.
- Sources: [MDN, inert](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/inert). [WCAG 2.4.7](https://www.w3.org/WAI/WCAG22/Understanding/focus-visible.html).

## D-032. A late answer does not move a person who opened another page
- Date: 2027-01-01
- Decided by: maintainer agreed to the behaviour, agent chose the technique
- What: `docs/architecture/web/data-layer.md`, rules 8 and 10. Login, register and logout redirect in the `mutate` call. Cached queries that a page still shows are reset instead of removed.
- Why: The redirect was in the `useMutation` options, which run also after the person has left. So a slow login or logout pulled them away from the page they had opened. TanStack Query skips the `mutate` callbacks once the component is gone. Without the redirect, a page that stays open also kept the likes of the old account, because removing a query does not refresh it.
- Rejected: An own helper that compares the page before and after, because it is more code than the library's own pattern. Waiting for the reset queries before the redirect, because the "Log out" button disappears first and the redirect is lost. Sending a person to login who opened the publish page before the logout answer, although FR-26 asks for it, because the maintainer finds the case too unlikely to handle.
- Overturn if: The shell with "Log out" stays mounted between pages. Then the callback runs after a page change too.
- Learn: A redirect can hide stale data. Taking it away showed which pages relied on it.
- Sources: [TkDodo, Mastering Mutations](https://tkdodo.eu/blog/mastering-mutations-in-react-query). [TanStack docs, mutations](https://tanstack.com/query/v5/docs/framework/react/guides/mutations).

## D-033. A web test is formatted before it is locked, and test builders get no type of their own
- Date: 2027-01-01
- Decided by: maintainer agreed to the plan and to leaving out the type, agent chose the technique
- What: `docs/specs/README.md`, the table under "Workflow". `pnpm spec:lock` runs `oxfmt --check` with the config of the package and writes nothing when a test fails. Packages without an oxfmt config, today api, are skipped.
- Why: `pnpm check` checks the format of the web, but it runs after the lock. An unformatted test was locked first, and the format fix then broke its lock.
- Rejected: Check api with the oxfmt defaults, because its four locked tests fail them and would have to be formatted and locked again. A type that only the test builders can produce, because `mockEndpoint` already checks every reply against the contract, so a hand-written account costs duplication, not a wrong test. It needs changes in 18 places, 12 of them in locked tests.
- Overturn if: Api gets an oxfmt config, which switches the check on by itself. For the type: a hand-written fixture hides a real bug.
- Learn: A check that runs after a file is frozen can only report a mistake. It has to run before.
- Sources: [Learning TypeScript, branded types](https://www.learningtypescript.com/articles/branded-types). Advisors: `type-safety/brands-need-an-actual-issue`, `type-safety/names-are-not-type-safety` (admitted).

## D-034. Production vulnerabilities block a merge, dev ones get a deadline
- Date: 2027-01-02
- Decided by: maintainer agreed to the deadlines, agent chose the technique
- What: `docs/architecture/dependencies.md`. CI audits production packages in each pull request and all packages once a day. The api image holds production packages only. Dependabot opens monthly updates.
- Why: On 2026-12-29 `pnpm audit` had 129 findings and nobody had noticed. A dev finding rarely reaches a user, so it must not stop unrelated work, but dev servers are attacked too: a Vite vulnerability was on the CISA list of exploited ones.
- Rejected: Block on every finding, because a new advisory in a build tool would stop all pull requests. Ignore dev packages, because that hides the exploited Vite case. Dependabot alerts instead of the daily audit, because they are a repository setting that no file here shows. Keep `@rsdoctor/rspack-plugin`, because both remaining high findings came through it and it served one script, `build:analyze`. Keep `@e18e/cli`, because it found only duplicate versions of indirect packages.
- Overturn if: Findings without a fix block merges so often that exceptions become routine.
- Learn: `pnpm audit --prod` trusts the label in `package.json`. `tsx` and `node-pg-migrate` ran in production as dev packages, so the production audit did not see them.
- Not verified: The deadlines of 3 and 30 days are a choice, not a standard. That Dependabot updates this pnpm 12 lockfile: its docs say so, the first run will show it.
- Sources: [pnpm audit](https://pnpm.io/cli/audit). [Dependabot options](https://docs.github.com/en/code-security/reference/supply-chain-security/dependabot-options-reference). Advisors, all admitted: `security/vulnerable-dependencies-risk-based-time-frames`, `security/remediation-deadline-starts-at-upstream-fix`, `security/vulnerability-ignore-covers-one-cve`, `security/dev-server-vulnerability-in-exploited-catalog`, `security/dependency-cooldowns-for`.
