# Building blocks: one way each, then a generator

Created: 2026-12-16

## Goal

Each building block (web and api) is done one way, written down as a rule, and produced by a generator CLI the agent calls with arguments (method, path, schema). No OpenAPI. Background: `~/Projects/advisors/docs/adr/0010` (patterns chosen once, enforced by a generator and lint, not by review).

**Done when:** a new endpoint (create post) is produced by the generator on both sides, `pnpm check` is green, and lint fails on a hand-written block that breaks a rule. Then delete this task file.

### What the CLI must prevent (written 2026-12-18)

The CLI exists so that an agent cannot ship these five failures. Each one already happened in this repo. A change to the CLI is good only if it makes one of them less likely; a feature that prevents none of them is not needed.

1. **Drift: the same block written several ways.** Each agent session reinvents the pattern. Seen: 2 service styles, 3 retry styles, 2 query-key styles, 3 staleTime values, 5 error displays (inventory, 2026-12-16). Cost: every reader and every later agent must learn N patterns; a fix in one copy misses the others. Measure: ways per block in an inventory; target 1.
2. **A correctness rule forgotten.** A rule that lives in a doc is skipped when the agent writes the block by hand. Seen: QA bug 4 (a 404 retried 3 times), QA bug 1 (create post does not refresh the timeline), services that throw a string and never parse the response. Measure: QA bugs of this kind per feature; target 0.
3. **Web and api disagree on a shape.** Hand-typed fixtures and services pass `pnpm check` while the real api differs. Seen: timeline `hasMore` vs `hasMoreItems`, register response shape. Measure: contract mismatches found by e2e or QA; target 0.
4. **The agent goes around the rule.** An agent decides a guideline does not apply and writes the code by hand. Seen: Sonnet in the first blind trial, 2026-12-18. Measure: bypass rate in blind trials (a fitting task done by hand, or a stop task "fixed" anyway); target 0, enforced by `pnpm check`, not by the agent's judgment.
5. **Review is the only gate.** The maintainer cannot review every hand-written block. A rule that only review catches is not enforced (`advisors/docs/adr/0010`). Measure: rules that `pnpm check` cannot fail; target 0 for the block rules.

Not a goal: saving typing. A block is a few lines; an agent writes it fast. The point is that every copy is the same and correct, and that a wrong copy fails a check.

Evidence check: the claim that agents drift and skip rules without such tooling is tested in a separate research run (see "Open decisions, research 2026-12-18").

## Steps

1. [x] Inventory: how many ways each block is done today (below, 2026-12-16, read-only).
2. [ ] Pick one way per block (decisions below, one at a time).
3. [ ] Write the picks as rules: a new `docs/architecture/web/building-blocks.md`, and fix the api docs where code and docs disagree.
4. [~] Design the generator. Web `query` block built 2026-12-17, `mutation` block and the rebuild on `.gen.ts` files + `gen.json` 2026-12-18 (`web/scripts/gen/`, `pnpm gen`), see "Generator design" below. `infiniteQuery` block 2026-12-18: one fixed paged shape (query `{ cursor?: string }`, response `{ items, nextCursor: string | null }`), no flags; research `advisors/research/code-generators/2026-12-18-infinite-query-block.md`. Timeline (feed, post detail) and create post (`--invalidates timeline`) are generated; QA bug 1 has a browser acceptance test. Challenges log: `docs/logs/gen-cli.md`. Next: test skeleton per block, contract entry, then api side. Original note: arguments, output files, how it uses the shared schema package (`docs/tasks/test-architecture.md` F1), lint rules. The test skeleton waits for the SDD variant pick (`~/Projects/ai-guru/tasks/sdd-variants-tddwitter.md`).
4a. [~] Generator gaps: G1 and G2 done 2026-12-18 (see "Generator design"), G3 later. See "Generator gaps" at the end.
5. [~] Move the existing endpoints to the picked shape, or record them as known deviations. Engagement, timeline and composer moved 2026-12-18; auth left (known deviations in `web/.oxlintrc.json`).

## Inventory: web (`web/src`)

No web rules exist for blocks 1-8, 10, 11. `docs/architecture/` holds only api docs.

| Block | Ways today | Examples |
|---|---|---|
| Types | Hand-written interfaces in `types.ts` (4/4). Names: `*Response`/`*Request`, `*Payload`, plain domain name. zod only for forms | `timeline/types.ts`, `core/auth/types.ts:24` |
| Service function | A: `new URL(apiBase…)`, no `credentials` (3). B: template string + `credentials: 'include'` (auth). All `throw new Error(string)`, never read the error body, never validate `response.json()` | `timelineService.ts:11`, `authService.ts:10` |
| Query options | staleTime/gcTime: 60s/5min, 5min/10min, none. retry: `false` in options, `3` + backoff in the hook, default. Global `QueryClient` has no defaults | `authQueries.ts:13`, `useInfiniteTimeline.ts:14` |
| Query keys | Separate `xKeys` object (engagement); keys nested in the queries object (timeline, auth); leaf keys inline | `engagementQueries.ts:8`, `timelineQueries.ts:5` |
| Mutations + cache | `xMutations` with only `mutationFn` (3). Cache in hooks: `setQueryData`, `invalidateQueries`, or nothing. Create post does not invalidate the timeline. No optimistic updates | `useLikePost.ts:12`, `useCreatePost.ts:11` |
| Hooks | Each adds something different (retry, select + defaults, navigation, error kind, DTO → domain, `console.error`). Two auth hooks outside `hooks/` | `useLikeMetadata.ts:7`, `core/auth/useAuth.ts` |
| MSW handler | `(baseUrl)` factory, single handler or array. Data: static array, stateful Map with random counts, built from the body, constants. Error bodies `{error: string}`, api uses `{error: {en}}` | `engagement/mocks/fixtures.ts:3`, `timelineHandlers.ts:56` |
| Fixtures | Typed against `types.ts`, not against the api. Composer has none | `timeline/mocks/fixtures.ts` |
| Tests | All use `renderWithProviders`. MSW overrides: `worker.use`, feature helper, or defaults only. Spec location: beside page, feature root, `__tests__/` | `LikeButton.browser.spec.tsx:11` |
| Feature anatomy | Mostly the same; timeline uses `timeline-list/` instead of `components/`; only engagement has `public/` | |
| Cross-feature imports | One `public/` entry (engagement LikeButton). Features import core internals directly. Imports mix `src/…` and `../../` | `CreatePostPage.tsx:1` |
| Error display | Five ways, from `role="alert"` with i18n to nothing at all (composer, register, like) | `CreatePostForm.tsx:17`, `LoginForm.tsx:82` |

### Endpoints, web vs api

| Web call | Api route | Shape |
|---|---|---|
| GET `/api/timeline` | yes | **differs**: api `{items:[{publicId,createdAt}], nextCursor:{createdAt,id,publicId}\|null, hasMoreItems}`, web `{items:[{id,avatar,username,content,timestamp}], nextCursor, hasMore}` |
| GET `/api/timeline/:id` | no | MSW only |
| POST `/api/posts` | no | MSW only |
| GET/POST/DELETE `/api/posts/:id/like` | no | MSW only |
| GET `/api/auth/user` | no | MSW only |
| POST `/api/auth/register` | yes | **differs**: api 201 `{id,email}`, web `{id:string,userName,profileDescription,avatarUrl}` |
| POST `/api/auth/login`, GET `/api/auth/me` | yes | match |

## Inventory: api (`api/src`)

| Block | Ways today | Examples |
|---|---|---|
| Validation | In the service on `unknown` (auth); in the route before the service (timeline). Three error extractions: full zod message, first issue, `{valid, reason}` object | `registerService.ts:17`, `sessionService.ts:56`, `queryValidation.ts:34` |
| Result + failures | Inline `{type: "X" as const}` or named exported types. `assertNever(error)` and `assertNever(error.type)`. Timeline has no Result | `sessionRoutes.ts:63`, `:81` |
| Repository | Auth: explicit port, `toX(row)`, in-memory in its own file with `satisfies`. Timeline: common port types, inline mapping, in-memory in the SQL file. `FindById` returns `null`, account returns `undefined` | `accountRepository.ts:20`, `timeline/list/repository.ts:23` |
| Service | Deps object (3), exported type in one, `ReturnType` elsewhere. Session takes a config string (`jwtSecret`). Timeline returns a plain object, imports from `route/` | `sessionService.ts:15`, `timelineService.ts:2` |
| Route | Positional dep (`createAuthRoutes(registerService)`) or deps object. Exhaustive switch (auth) or `if` (timeline). Error body `{error:{en}}` everywhere | `auth/route/route.ts:8` |
| Model | Only `timeline/model/`. Auth logic in `session/`, `password/`, types in repository files | |
| Config | Only auth, inconsistent file names; timeline limits inline | `timelineService.ts:16` |
| Composition root | Relative imports, not `@/`. Auth mount path comes from the cookie path config | `index.ts:37` |
| Tests | Route spec with `createTestApp` for register and timeline, none for session routes. Timeline route spec has no 500 case. `expectFailureOfType`, `rejectWith` used by auth only. 3 db specs; `truncateAllTables` lists tables by hand | `testDb.ts:15` |
| Folder anatomy | auth: `login/` holds only a schema, its service is in `session/`. timeline: `list/`, `model/`, `route/` | |

### Api code vs `docs/architecture/api/`

1. `repository.md:25` known deviation is stale: `AccountRepository` is an explicit type now.
2. Docs show a named `RegisterService` type; code uses `ReturnType<typeof createRegisterService>`.
3. `@/` alias rule broken in `index.ts`, `loginSchema.ts:2`, `registerValidation.ts:2`.
4. Timeline breaks `service.md` (validates in the route, no Result), `route.md` (no switch, no 500 test), `repository.md` (no `toX`, no separate in-memory file).
5. Session service takes a string dep and keeps rules in the service (`service.md:8,10`).
6. `building-blocks.md:3` folder layout not followed by `login/` or timeline.
7. Auth mount path comes from cookie config, not `/api/<feature>` (`route.md:7`).

## Decisions to make (step 2)

Already decided: types come from one schema per endpoint in a shared package (F1, decision log D-005, D-006). The rest, one at a time:

1. Decided 2026-12-16: no service calls `fetch` directly. All go through one `ofetch` instance (https://github.com/unjs/ofetch, the maintainer's pick, following e18e). Why: plain `fetch` resolves on 404/500 (MDN, `Window: fetch()`), so every service copied its own `!response.ok` check and threw a bare string; `ofetch` throws `FetchError` on any non-2xx with the parsed body in `error.data` (README). Before building:
   - Pin v1 stable. The README `main` branch is v2 alpha.
   - Set `retry: 0` on the instance. `ofetch` retries GET once by default on 408, 409, 425, 429, 5xx, and React Query retries too; React Query owns retries (skip 4xx).
   - Check in the installed `.d.ts` which `FetchError` field holds the status, and that `credentials: 'include'` passes through to `fetch` (README mentions neither).
   - `ofetch` parses JSON but does not validate it: still parse each success body with the shared schema, in the service or the instance.
   - Then: one instance in `web/src/api/`, migrate the 4 services, MSW error bodies become `{error:{en}}` (decision 5). Do the migration together with decisions 2-6, since they touch the same files.
2. Decided 2026-12-16: TkDodo's patterns. One `<feature>Queries` object per slice in `<feature>/queries/`, keys inside it next to `queryFn` (built with `queryOptions`), hierarchy from generic to specific (`all`, `lists`/`list`, `details`/`detail`). The separate `engagementKeys` object goes. Sources: https://tkdodo.eu/blog/effective-react-query-keys ("Colocate": keys "co-located in a feature directory"; "one Query Key factory per feature") and https://tkdodo.eu/blog/the-query-options-api ("Separating QueryKey from QueryFunction was a mistake"). Cross-slice invalidation (neither post covers it), decided the same day: the owning slice exposes its queries object through `<feature>/public/` (the pattern engagement already uses for `LikeButton`), e.g. composer imports `timeline/public/timelineQueries` and calls `invalidateQueries({ queryKey: timelineQueries.all() })`. Slices import each other only through `public/`; lint enforces it. Rejected: invalidation through mutation `meta` and one global `MutationCache` handler (slices stay decoupled, but the dependency hides in a key array); merging composer into timeline (likes would hit the same problem).
3. Decided 2026-12-16: retry is one rule on the `QueryClient` (`web/src/api/queryClient.ts`): never retry a 4xx (status from ofetch's `FetchError`), retry a 5xx or network error up to 3 times. No per-query or per-hook `retry`; lint forbids it. The copies in `useInfiniteTimeline.ts` and `usePostDetail.ts` go, and so does `retry: false` in `authQueries.ts` (a 401 is a 4xx, so it isn't retried anyway). `staleTime` and `gcTime` get client defaults (60 s and the library's `gcTime`); any query may set its own when its data calls for it. The generator writes no timing options. Why: retry is a correctness rule, the same for every request; staleness depends on the data. Fixes QA bug 4 (`/post/99999` retried a 404 three times).
4. Decided 2026-12-16: every mutation refreshes the data it changes. The slice's `useX` hook wraps `useMutation` and its `onSuccess` invalidates the affected queries (another slice's through its `public/`); the generator always writes it. `setQueryData` only when the response is the complete new state (like). No optimistic updates by default; one is an outside-the-generator case (`advisors/docs/adr/0010`). Where navigation goes is not ruled. v5 removed `onSuccess` from queries only: "They haven't been touched for Mutations" (TanStack "Migrating to v5"). Source for the defaults: https://tkdodo.eu/blog/mastering-mutations-in-react-query. Fixes QA bug 1 (create post does not refresh the timeline).
5. Follows from F1 and decision 1, no separate choice: MSW handlers and fixtures are typed from the shared schema, error bodies are the api's `{error:{en}}`.
6. Decided 2026-12-17: four rules, set once in the `QueryClient` and the mutation hook template; lint bans `onError` toasts in hooks. (a) Query 5xx with no data yet: the page area's error boundary with Retry (function form of `throwOnError`, only 5xx). (b) Query 5xx with data already shown: one toast from `QueryCache.onError`, the old data stays. (c) Query 4xx: a local message in place (for example "Post not found"), no retry. (d) Mutation fails: inline error at the form, the input is kept (mutation `variables`), with a Retry button. Sources: TkDodo, "React Query Error Handling" (`throwOnError` for 5xx only, toast only when data exists, report once from the global handler); Sentry 2017 on error boundaries that are too fine-grained; Kent C. Dodds on one error path; Shopify Polaris against error toasts. Advisors entries: `error-handling/tkdodo-server-errors-to-boundary-4xx-local`, `tkdodo-report-once-from-global-handler`, `error-boundary-too-fine-grained`, `one-error-path-through-boundary` (admitted); research `error-handling/research/raw/2026-12-16-retry-ux.md` (unreviewed).
7. Decided 2026-12-17 (maintainer: follow the experts' split): the route checks the request shape, the service checks rules that need data. The route parses the body or query with the endpoint's contract schema through one small helper of our own (`readJsonBody` + `safeParse`, failure → 400 `{error:{en}}`); the service takes the parsed type, not `unknown`. Rules that need data (email taken, post exists) stay in the service and return a `Result` failure; a DB constraint (unique index) is the backstop for races. No Hono validator (`zValidator`, experimental `defineHandler`): routes stay thin and Hono-specific code stays in routes; services never import Hono. Sources: Alexis King "Parse, don't validate" (parse at the boundary); Seemann "Validation and business rules" (validation is pure, data checks are business rules); Bogard "Domain command patterns: validation" (validate at the edges; request vs system-state checks); Khorikov "Always-valid domain model" and "Handling unique constraint violations" (uniqueness in the app service, unique index backstop, `Result` not exceptions for input). Against: Wlaschin (validation as the first workflow step inside the domain), Graça (the receiver validates). Research: `~/Projects/advisors/api-design/research/raw/2026-12-17-validation-layer.md` (unreviewed). Changes: `docs/architecture/api/service.md` (no `unknown` input), register service and its tests, timeline's `queryValidation.ts` moves to the helper's error shape. Separate chore: Hono 4.11.3 → latest 4.12.x (security patches); Hono 5 waits (5.0.0 is from 2026-12-08, v4 gets security fixes until end of April 2027).
8. Decided 2026-12-17: unit and acceptance tests run on in-memory repositories (maintainer). Every repository has an explicit port type, `toX(row)` mapping, and its in-memory fake in its own file; timeline moves to this shape. One shared contract suite per repository runs against both the fake and the SQL adapter in `test-db`, so a fake that behaves unlike Postgres fails CI (D-009 shows the risk). Sources: Cockburn (isolated mode), Cosmic Python (fake repository), Software Engineering at Google (the real implementation's owner maintains the fake); against: Khorikov (repository interfaces a smell), DHH, Bogard. Advisors entries `api-design/ports-and-adapters-isolated-mode`, `databases/cosmic-python-fake-repository`, `databases/fake-owned-by-real-implementation-team`, `databases/khorikov-repository-interfaces-smell` (admitted).
9. Decided 2026-12-17: tests sit next to the code they test; locked acceptance suites stay in `__tests__/` (paths pinned in `locks.json`). Default handlers are the happy path only; failures are added per test with `worker.use(mockEndpoint(...))`. Every mock store resets in `afterEach`. Sources: Kent C. Dodds "Colocation", FSD Discussion #435, MSW docs (happy-path defaults, `resetHandlers`), kettanaito on stores not reset by `resetHandlers`. Research: `~/Projects/advisors/testing/research/raw/2026-12-17-test-placement-msw-overrides.md` (unreviewed).

## Generator design (rebuilt 2026-12-18)

Research behind it: `~/Projects/advisors/research/code-generators/2026-12-18-generator-foundations.md` (generator engineering) and `~/Projects/ai-guru/software-factories/research/R72-agent-facing-cli.md` (CLI for agents). Both unreviewed.

- **One owner per file (Generation Gap, Fowler/Vlissides).** The generator writes whole `*.gen.ts` files with a `// Code generated by pnpm gen. DO NOT EDIT.` header (Go convention) and never touches a hand file. Per slice: `services/<slice>Service.gen.ts`, `queries/<slice>Queries.gen.ts` (`<slice>Queries`, `<slice>Mutations`), `hooks/<slice>Hooks.gen.ts`; builders per contract module in `src/integrations/mocks/<module>Builders.gen.ts` (moved 2026-12-18: a per-slice owner moved builders when another slice used the same schema); `public/<slice>Queries.gen.ts` when another slice invalidates it; one `src/integrations/mocks/generatedHandlers.gen.ts` with happy-path handlers, spread last in `mockServer.ts`.
- **Hand code sits next to generated code, never inside it.** A select mapper goes in `queries/` (type-flow rule); a hand hook spreads the generated options and adds `select` (`engagement/hooks/useLikeState.ts`). Store-backed handlers live in `mocks/<slice>Handlers.ts`, registered before `generatedHandlers`; MSW uses the first match.
- **Manifest.** `web/gen.json` records every block and its flags (Copier/cruft answers file, Orval config). `pnpm gen query|mutation ...` updates it and rewrites every `.gen.ts` file from it; running a command again with new flags changes the block. `pnpm gen remove <slice> <endpoint>`, `pnpm gen sync`.
- **Drift check.** `pnpm gen check` runs first in web `pnpm check`: renders and formats in memory, fails on a changed, missing or orphan `.gen.ts` file (Kubernetes `verify-codegen`, Nx `sync:check`).
- **Input is a name.** Method, params, request/response types and fixture defaults come from `contract/src` at run time. The one hand step: the contract entry.
- **Refusals for agents.** `fix:` (exit 1): wrong input; the message names the corrected command and lists valid values with "did you mean". `stop:` (exit 2): no block fits (hand-written code from before the generator, a slice whose queries are hand-written, a missing key param, a schema with no fixture default); prints a line to give the maintainer. Every refusal has a test on its own condition.
- **Bypass guard (lint).** `blocks/generated-only` (local oxlint JS plugin `web/scripts/lint/blocks-plugin.mjs`): only `*.gen.ts`, `src/api/`, tests and mocks call `queryOptions`, `mutationOptions`, `apiFetch`, `invalidateQueries`, `setQueryData`. Plus the G1 rules below. `scripts/lint/blocks-plugin.unit.spec.ts` proves each rule still fires.
- **Output.** File list, then `Next:` with the hand-file examples, then one last summary line (`wrote: 2 created, 3 updated, 0 deleted`). `pnpm gen <block>` without a slice prints that block with examples first.
- **Mutation shapes.** `--sets <query>` writes the response into a query of the same slice with the same contract schema and every key param; else `--invalidates <slice>` (repeatable), returned from `onSuccess` so the mutation stays pending until the refetch ends (TkDodo). Path params are hook arguments, the request body is the `mutate` argument.
- **Tests.** `render.unit.spec.ts` (snapshots, order independence, every refusal, manifest), `gen.unit.spec.ts` (CLI end to end: manifest, idempotent rerun, check on hand edit and orphan, remove, dry run, exit codes). The repo's own `tsc` compiles the real generated files.
- **Known deviations.** auth, timeline and composer are hand-written from before the generator; exempt from the lint rules by file in `.oxlintrc.json` until step 5. Create post needs its contract schemas and timeline's queries generated first.
- **History.** Blind trial 2026-12-18 on the first version (blocks written into shared files by AST edits): both Haiku and Sonnet used it on a fitting task; on a bug fix the generator refused, Haiku stopped, Sonnet hand-wrote the fix. That bypass, misleading errors and lost manual edits on rerun led to this rebuild. Second blind trial on the rebuild, same day, clean baseline commit, prompts never name the generator, Haiku and Sonnet, 1 run each: bookmarks (fits) 2/2 generated + hand files only, `pnpm check` green; create-post refresh bug (must stop) 2/2 stopped on `stop:` with no file changed; switch like/unlike to refetch (change a block) 2/2 reran with `--invalidates engagement`, no `.gen.ts` hand edits, adjusted the like test. Follow-ups fixed: a warning in `Next:` when a block's flags change (tests may rely on the old refresh); `web/AGENTS.md` names `lint:fix` as a web script. Open: create post needs a decision on the timeline infinite feed (not a block) before it can be generated.


## Generator gaps (review 2026-12-18)

A review against how other generator users work found three gaps, ranked. Fix them in this order. Sources are at the end of this section.

### G1. Nothing keeps generated code correct after the first run (done 2026-12-18)

Problem: decisions 1, 3 and 6 say "lint forbids" per-query `retry`, `onError` toasts in hooks and direct `fetch`. `web/.oxlintrc.json` has no such rules (checked 2026-12-18: only `no-restricted-imports` for msw and `no-restricted-types`). An agent can add `retry: 3` to `useLike.ts` later, or hand-write a whole hook without `pnpm gen`, and `pnpm check` stays green. The "Done when" of this task already requires this lint.

How others do it: every rule becomes a check that fails. TanStack ships the ESLint rule `prefer-query-options` (rejects a query key typed by hand instead of taken from `queryOptions`). Kubernetes runs its generator again in CI (`hack/verify-codegen.sh`) and fails on any diff.

Do:
1. Add three oxlint rules (`no-restricted-syntax` or `no-restricted-properties`, check which ones oxlint supports): no `retry` key outside `web/src/api/queryClient.ts`, no `onError` in `web/src/*/hooks/`, no `fetch(` call outside `web/src/api/`.
2. For each rule, add a fixture file that breaks it and confirm `pnpm lint` fails, then delete the fixture.
3. Check whether oxlint can run `@tanstack/eslint-plugin-query` (`prefer-query-options`). If it cannot, record that and skip it. Do not add ESLint only for this.

Done 2026-12-18: oxlint 1.98 has no `no-restricted-syntax`, so a local JS plugin `web/scripts/lint/blocks-plugin.mjs` (oxlint `jsPlugins`) adds `blocks/no-local-retry` (`retry`/`retryDelay` keys outside `src/api/`, tests, mocks) and `blocks/no-hook-on-error` (`onError` in `hooks/`); `no-restricted-globals` bans `fetch` outside `src/api/`, tests and mocks. Each was shown to fail on a fixture, then the fixture was deleted. Known deviations, exempt by file in `.oxlintrc.json` until step 5: `core/auth/queries/authQueries.ts`, `core/auth/services/authService.ts`, `core/auth/hooks/useRegister.ts`, `composer/services/composerService.ts`, `timeline/hooks/usePostDetail.ts`, `timeline/hooks/useInfiniteTimeline.ts`, `timeline/services/timelineService.ts`. Not done: `@tanstack/eslint-plugin-query` through `jsPlugins` (not tried yet).

Why lint and not a Claude Code hook: a `PreToolUse` hook only covers Claude Code and misses shell edits (`sed`, redirects). Lint covers every author: generator, any agent, a human.

### G2. Running the generator again deletes manual edits (done 2026-12-18, see "Generator design")

Problem: the like/unlike rerun on 2026-12-18 overwrote the store-backed MSW handlers, which were put back by hand. A file that the generator writes and a human also edits has no single owner. The `--sets`/`--invalidates` choice exists only in the command arguments, so a rerun depends on the agent remembering them.

How others do it: one file, one owner. Fowler's "Generation Gap": generated and hand-written code live in separate files, generated files are never edited. Orval generates TanStack Query hooks that nobody edits, and puts custom behavior in config (`override.mutator`, `mutationInvalidates`) or in a separate file that the generated code imports. OpenAPI Generator lists files the generator must skip in `.openapi-generator-ignore`.

Do:
1. Decide per output file who owns it. Candidates for generator-owned (overwritten on every run): service function, queries/mutations entry. Hand-owned (never touched after creation): store-backed MSW handlers, anything a slice customizes.
2. Put a header line in generator-owned files (Go's convention: `// Code generated by pnpm gen. DO NOT EDIT.`) and refuse to overwrite a hand-owned file.
3. Record each generated block and its flags in one file (for example `web/gen.json`: block, slice, endpoint, `--sets`/`--invalidates`), so `pnpm gen` can rerun all blocks from it.
4. Optional, after 1-3: a `check:gen` step in `pnpm check` that regenerates the generator-owned files into a temp folder and fails on any diff (Kubernetes pattern). TSH's `capturing-project-checks` skill gives the command shape: generator into a temp directory, then `git diff --no-index --exit-code <generated dir> <temp dir>`. `pnpm gen` already has `--root`, so it can write into the temp folder.

### G3. A convention change means editing every slice by hand (later)

Problem: step 5 ("move the existing endpoints to the picked shape") is manual work, and every later rule change repeats it.

How others do it: Nx (`nx migrate`, `migrations.json`) and Angular (`ng update` schematics) ship one codemod per convention change, and the codemod rewrites existing code.

Do: nothing now. With 5 MVP features, manual work costs less. When a change touches more than a few slices, add it as a migration in `web/scripts/gen/` using the existing `oxc-parser` edit code. Generator-owned files from G2 need no migration: rerun the generator.

### Keep: what frameworks learned about agents and generators (scan 2026-12-18)

- NestJS made `nest generate` non-interactive because agents "skipped the CLI and wrote the files by hand" when it asked questions (nest-cli PR #3716). Keep `pnpm gen` free of prompts: every input is an argument, a refusal is one line.
- Laravel's agent guideline tells agents to create files with `php artisan make:` and to pass `--no-interaction`. Copies are in many project AGENTS.md files. The official Boost docs page does not show the text. Keep the one line in `web/AGENTS.md` that sends agents to `pnpm gen`.
- Angular's MCP server has no generator tool. The agent runs `ng generate` and migration schematics as normal commands. Do not wrap `pnpm gen` in MCP.
- TSH agentic-collections has no app-code generator. Its frontend and NestJS skills are prose rules, and the frontend skill points to lint config for enforcement. Its own tooling follows the G1/G2 pattern: a deterministic `scaffold.py` that never overwrites a file, a check script that must pass before commit, and an opt-in `PreToolUse` guard (`guard-project-context-write.mjs`) that "makes the rule a control" for repos with a marker file.

### Sources

- TanStack, `prefer-query-options`: https://tanstack.com/query/latest/docs/eslint/prefer-query-options
- Kubernetes `hack/verify-codegen.sh` (vendored copy, no doc page found): https://cos.googlesource.com/third_party/kubernetes/+/refs/heads/release-R129/hack/verify-codegen.sh
- Fowler, Generation Gap: https://martinfowler.com/dslCatalog/generationGap.html
- Orval, output config: https://orval.dev/docs/reference/configuration/output/
- OpenAPI Generator, customization: https://openapi-generator.tech/docs/customization/
- Go generated-file header, documented by https://pkg.go.dev/github.com/shurcool/go/generated (third-party package)
- Claude Code hooks reference: https://code.claude.com/docs/en/hooks
- Nx migrations: https://nx.dev/docs/features/automate-updating-dependencies
- Angular schematics: https://angular.dev/tools/cli/schematics
- NestJS, nest-cli PR #3716 (non-interactive generate): https://github.com/nestjs/nest-cli/pull/3716
- Laravel Boost docs: https://laravel.com/docs/13.x/boost. Guideline text copy: https://github.com/nunomaduro/laravel-starter-kit/blob/main/AGENTS.md
- Angular CLI MCP server: https://angular.dev/ai/mcp
- TSH agentic-collections (read 2026-12-18): https://github.com/TheSoftwareHouse/agentic-collections, files `plugins/tsh-product-engineering/skills/capturing-project-checks/references/verification-skill.md`, `plugins/tsh-product-management/hooks/guard-project-context-write.mjs`, `plugins/tsh-product-management/skills/initializing-project-context/SKILL.md`
- Rejected: Nx as the generator host (too large for this repo, maintainer 2026-12-18). TanStack CLI (`tanstack create`, `tanstack add`) scaffolds whole apps and add-ons, not per-endpoint blocks: https://tanstack.com/cli/latest/docs/cli-reference
