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
4. **The agent goes around the rule.** An agent decides a guideline does not apply and writes the code by hand. Seen: Sonnet in the first blind trial, 2026-12-18. Measure: bypass rate in blind trials (a fitting task done by hand, or a stop task "fixed" anyway); target 0 blocks that break the pattern. Changed 2026-12-23 (maintainer): writing a block by hand is fine as long as it follows the boilerplate. No new check enforces that for now; an occasional compliance scan finds the ones that do not, and a pattern the scan keeps finding becomes a lint rule.
5. **Review is the only gate.** The maintainer cannot review every hand-written block. A rule that only review catches is not enforced (`advisors/docs/adr/0010`). Measure: rules that `pnpm check` cannot fail; target 0 for the block rules.

Not a goal: saving typing. A block is a few lines; an agent writes it fast. The point is that every copy is the same and correct, and that a wrong copy fails a check.

Evidence check: the claim that agents drift and skip rules without such tooling is tested in a separate research run (see "Open decisions, research 2026-12-18").

## Steps

1. [x] Inventory: how many ways each block is done today (below, 2026-12-16, read-only).
2. [ ] Pick one way per block (decisions below, one at a time).
3. [ ] Write the picks as rules: a new `docs/architecture/web/building-blocks.md`, and fix the api docs where code and docs disagree.
4. [~] Design the generator. Rebuilt 2026-12-21 as create once, then edit: see "Generator design" below, which replaces the `.gen.ts` + `gen.json` design named in this step. Web `query` block built 2026-12-17, `mutation` block and the rebuild on `.gen.ts` files + `gen.json` 2026-12-18 (`web/scripts/gen/`, `pnpm gen`), see "Generator design" below. `infiniteQuery` block 2026-12-18: one fixed paged shape (query `{ cursor?: string }`, response `{ items, nextCursor: string | null }`), no flags; research `advisors/research/code-generators/2026-12-18-infinite-query-block.md`. Timeline (feed, post detail) and create post (`--invalidates timeline`) are generated; QA bug 1 has a browser acceptance test. Challenges log: `docs/logs/gen-cli.md`. Next: test skeleton per block, contract entry, then api side. Original note: arguments, output files, how it uses the shared schema package (`docs/tasks/test-architecture.md` F1), lint rules. The test skeleton waits for the SDD variant pick (`~/Projects/ai-guru/tasks/sdd-variants-tddwitter.md`).
4a. [~] Generator gaps: G1 done 2026-12-18, G2 solved differently since 2026-12-21 (never overwrite), G3 later. See "Generator gaps" at the end.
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
2. Decided 2026-12-23 (maintainer), after a trial since 2026-12-21: each endpoint has its own `<endpoint>Query.ts` or `<endpoint>Mutation.ts`, and the slice shares one `<slice>Keys.ts` with the root key; another slice imports it through `public/<slice>Keys.ts`. Reason: the CLI then only creates files and never inserts into one an agent has edited. Each key stays next to its `queryFn`; only the slice root key is shared. `core/auth` still has the old shape. Replaces the one-object-per-slice part of the decision below; its `all()` root key, colocated keys and `public/` invalidation still hold, now through `<slice>Keys`. Decided 2026-12-16: TkDodo's patterns. One `<feature>Queries` object per slice in `<feature>/queries/`, keys inside it next to `queryFn` (built with `queryOptions`), hierarchy from generic to specific (`all`, `lists`/`list`, `details`/`detail`). The separate `engagementKeys` object goes. Sources: https://tkdodo.eu/blog/effective-react-query-keys ("Colocate": keys "co-located in a feature directory"; "one Query Key factory per feature") and https://tkdodo.eu/blog/the-query-options-api ("Separating QueryKey from QueryFunction was a mistake"). Cross-slice invalidation (neither post covers it), decided the same day: the owning slice exposes its queries object through `<feature>/public/` (the pattern engagement already uses for `LikeButton`), e.g. composer imports `timeline/public/timelineQueries` and calls `invalidateQueries({ queryKey: timelineQueries.all() })`. Slices import each other only through `public/`; lint enforces it. Rejected: invalidation through mutation `meta` and one global `MutationCache` handler (slices stay decoupled, but the dependency hides in a key array); merging composer into timeline (likes would hit the same problem).
3. Decided 2026-12-16: retry is one rule on the `QueryClient` (`web/src/api/queryClient.ts`): never retry a 4xx (status from ofetch's `FetchError`), retry a 5xx or network error up to 3 times. No per-query or per-hook `retry`; lint forbids it. The copies in `useInfiniteTimeline.ts` and `usePostDetail.ts` go, and so does `retry: false` in `authQueries.ts` (a 401 is a 4xx, so it isn't retried anyway). `staleTime` and `gcTime` get client defaults (60 s and the library's `gcTime`); any query may set its own when its data calls for it. The generator writes no timing options. Why: retry is a correctness rule, the same for every request; staleness depends on the data. Fixes QA bug 4 (`/post/99999` retried a 404 three times).
4. Decided 2026-12-16: every mutation refreshes the data it changes. The slice's `useX` hook wraps `useMutation` and its `onSuccess` invalidates the affected queries (another slice's through its `public/`); the generator always writes it. `setQueryData` only when the response is the complete new state (like). No optimistic updates by default; one is an outside-the-generator case (`advisors/docs/adr/0010`). Where navigation goes is not ruled. v5 removed `onSuccess` from queries only: "They haven't been touched for Mutations" (TanStack "Migrating to v5"). Source for the defaults: https://tkdodo.eu/blog/mastering-mutations-in-react-query. Fixes QA bug 1 (create post does not refresh the timeline).
5. Follows from F1 and decision 1, no separate choice: MSW handlers and fixtures are typed from the shared schema, error bodies are the api's `{error:{en}}`.
6. Decided 2026-12-17: four rules, set once in the `QueryClient` and the mutation hook template; lint bans `onError` toasts in hooks. (a) Query 5xx with no data yet: the page area's error boundary with Retry (function form of `throwOnError`, only 5xx). (b) Query 5xx with data already shown: one toast from `QueryCache.onError`, the old data stays. (c) Query 4xx: a local message in place (for example "Post not found"), no retry. (d) Mutation fails: inline error at the form, the input is kept (mutation `variables`), with a Retry button. Sources: TkDodo, "React Query Error Handling" (`throwOnError` for 5xx only, toast only when data exists, report once from the global handler); Sentry 2017 on error boundaries that are too fine-grained; Kent C. Dodds on one error path; Shopify Polaris against error toasts. Advisors entries: `error-handling/tkdodo-server-errors-to-boundary-4xx-local`, `tkdodo-report-once-from-global-handler`, `error-boundary-too-fine-grained`, `one-error-path-through-boundary` (admitted); research `error-handling/research/raw/2026-12-16-retry-ux.md` (unreviewed).
7. Decided 2026-12-17 (maintainer: follow the experts' split): the route checks the request shape, the service checks rules that need data. The route parses the body or query with the endpoint's contract schema through one small helper of our own (`readJsonBody` + `safeParse`, failure → 400 `{error:{en}}`); the service takes the parsed type, not `unknown`. Rules that need data (email taken, post exists) stay in the service and return a `Result` failure; a DB constraint (unique index) is the backstop for races. No Hono validator (`zValidator`, experimental `defineHandler`): routes stay thin and Hono-specific code stays in routes; services never import Hono. Sources: Alexis King "Parse, don't validate" (parse at the boundary); Seemann "Validation and business rules" (validation is pure, data checks are business rules); Bogard "Domain command patterns: validation" (validate at the edges; request vs system-state checks); Khorikov "Always-valid domain model" and "Handling unique constraint violations" (uniqueness in the app service, unique index backstop, `Result` not exceptions for input). Against: Wlaschin (validation as the first workflow step inside the domain), Graça (the receiver validates). Research: `~/Projects/advisors/api-design/research/raw/2026-12-17-validation-layer.md` (unreviewed). Changes: `docs/architecture/api/service.md` (no `unknown` input), register service and its tests, timeline's `queryValidation.ts` moves to the helper's error shape. Separate chore: Hono 4.11.3 → latest 4.12.x (security patches); Hono 5 waits (5.0.0 is from 2026-12-08, v4 gets security fixes until end of April 2027).
8. Decided 2026-12-17: unit and acceptance tests run on in-memory repositories (maintainer). Every repository has an explicit port type, `toX(row)` mapping, and its in-memory fake in its own file; timeline moves to this shape. One shared contract suite per repository runs against both the fake and the SQL adapter in `test-db`, so a fake that behaves unlike Postgres fails CI (D-009 shows the risk). Sources: Cockburn (isolated mode), Cosmic Python (fake repository), Software Engineering at Google (the real implementation's owner maintains the fake); against: Khorikov (repository interfaces a smell), DHH, Bogard. Advisors entries `api-design/ports-and-adapters-isolated-mode`, `databases/cosmic-python-fake-repository`, `databases/fake-owned-by-real-implementation-team`, `databases/khorikov-repository-interfaces-smell` (admitted).
9. Decided 2026-12-17: tests sit next to the code they test; locked acceptance suites stay in `__tests__/` (paths pinned in `locks.json`). Default handlers are the happy path only; failures are added per test with `worker.use(mockEndpoint(...))`. Every mock store resets in `afterEach`. Sources: Kent C. Dodds "Colocation", FSD Discussion #435, MSW docs (happy-path defaults, `resetHandlers`), kettanaito on stores not reset by `resetHandlers`. Research: `~/Projects/advisors/testing/research/raw/2026-12-17-test-placement-msw-overrides.md` (unreviewed).

## Generator design (rebuilt 2026-12-21)

Create once, then edit. The CLI writes the first version of a block in the project patterns; from then on it is normal code and the agent edits it. It replaces the 2026-12-18 design (`.gen.ts` files, `gen.json`, `sync`, `check`, `remove`), which is in git history. Research behind both: `~/Projects/advisors/research/code-generators/2026-12-18-generator-foundations.md` and `~/Projects/ai-guru/agent-experience/research/R72-agent-facing-cli.md`, both unreviewed.

- **Commands.** `query`, `infiniteQuery`, `mutation`. One command is one whole job; a small difference is a flag. A `component` command was tried and removed: both agents in the trial replaced everything it wrote.
- **Code shape.** `web/scripts/gen/gen.ts` reads arguments, asks the command for its files in memory, refuses if a block exists, formats, writes last. One module per command in `commands/`, listed in `commands.ts`. A new command is one module plus one line there.
- **Files per endpoint.** `services/`, `queries/`, `hooks/` and `mocks/<endpoint>Handler.ts` in the slice, a builder per contract type in `src/integrations/mocks/build<Type>.ts`, and the shared `queries/<slice>Keys.ts` (decision 2).
- **Never overwrite.** If the block exists, also under another file name in the slice, the command prints `fix:` and the file to edit. It also refuses an endpoint that a service in any other slice already calls. Shared files (keys, builders) are created only when missing.
- **Input is a name.** Method, params, types and fixture defaults come from `contract/src` at run time. The contract entry is written by hand first.
- **Steps left by hand are printed.** `Next:` names the handler registration in `mockServer.ts` and, while the slice has no `i18n/en.json`, the three files in `web/src/i18n` that register one.
- **Refusals.** `fix:` (exit 1): wrong input, with the corrected command or "did you mean". `stop:` (exit 2, also from the root script): no block fits; prints a line for the maintainer.
- **Mutation shapes.** `--sets <query>` writes the response into a query of the same slice with the same contract schema and every key param; else `--invalidates <slice>` (repeatable), returned from `onSuccess` so the mutation stays pending until the refetch ends (TkDodo).
- **Lint that stays.** `blocks/no-local-retry`, `blocks/no-hook-on-error` and the `fetch` ban (G1). `blocks/generated-only` is gone, because it forbade the edits we now want.
- **Tests.** `gen.unit.spec.ts` runs the real program in a temp folder: files, messages, exit codes, kept edits, two runs at once. One test type-checks and lints fresh output. Three tests run fresh output against a stubbed `fetch`: requests, parsed responses, the next page cursor, the `--sets` cache write and the `--invalidates` refetch.
- **Given up on purpose.** A pattern change no longer updates old files in one run, and no check forces an agent to use the CLI. The spec names the commands instead (`docs/specs/README.md`, "Building blocks").
- **Trial.** 2026-12-21, see `docs/logs/gen-cli.md`.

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

### G2. Running the generator again deletes manual edits (solved 2026-12-21: it never overwrites)

The "Do" list below was built on 2026-12-18 and removed on 2026-12-21.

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

Do: nothing now. With 5 MVP features, manual work costs less. When a change touches more than a few slices, write a one-off codemod. Since 2026-12-21 this covers every block, because no file can be regenerated.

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

## Api side: ideas to review (2026-12-20, proposed, nothing decided or built)

Written before the 2026-12-21 rebuild. Where A6 says `.gen.ts` or "never touches a hand file", the web generator no longer works that way.

From a research pass on how agents use tools and generators. Repo facts were read on 2026-12-20. Full notes: `~/Projects/ai-guru/agent-experience/research/`, R75 (measurements), R76 (generators), R77 (check, skill or instruction), R78 (case against). "Inference" marks what no source tested.

Main point: no source found compares a generator plus checks with a good reference slice plus the same checks. So settle the rules and checks first (A1-A4), then run a trial (A5), and build the api generator (A6) only if the trial supports it.

### A1. Make the api docs match decision 7

- Problem: decision 7 says the route parses and the service takes the parsed type. Docs and auth code both still follow the old rule, so an agent that reads them will write the old way.
- Old rule is in: `docs/architecture/api/service.md:3,9,22`, `route.md:9,23`, `building-blocks.md:9`, `result.md:14-23`, `.agents/skills/hono-api/SKILL.md:66` and its route factory, `references/rpc.md:14`, `references/cookies-jwt.md` (about line 113).
- Do: change the docs, the skill, and the register and session code together. Timeline already parses in its route and passes typed data. It still needs the contract schema and the shared helper.
- Why together: if the code moves and the docs do not, agents follow the docs. In the 160 runs of one study without a "code wins" sentence, 90.1% of choices followed the stale instruction file (Xu and Wu, https://arxiv.org/abs/2610.30571). It tested always-loaded files, so the effect for docs opened on demand may be weaker.
- Open: the contract holds the wire shape only, and "Validation rules and messages stay in the api" (`docs/specs/api-contract.md:41`). Email format and password limits live in `loginSchema.ts` and `registerValidation.ts`. Decision 7 says the route parses with the contract schema. Decide where these rules run: an api schema that satisfies the contract type, used by the route, fits both texts.

### A2. Make sure SQL work runs `test:db`

- Today: `pnpm check` leaves out `test:db` on purpose (`docs/tasks/docker.md` R2, so that hooks never need Docker). CI blocks on it. The spec or task must name it for SQL adapter work.
- Gap: an agent whose task does not name it stops on a green check. `implement-spec/SKILL.md:22` says: "When `pnpm check` is green, write the report immediately".
- Why: "Agents stop when the check passes" (Poehnelt, A4). In a backend study, data-layer defects were the first root cause among logic errors for every model analyzed, 48.4% on average (https://arxiv.org/abs/2605.06445, no Claude models).
- Options: (a) one line in `AGENTS.md` and in `implement-spec/SKILL.md`: after a change to a SQL repository or a migration, also run `pnpm test:db`. (b) `pnpm check` runs it when those paths changed. (b) reverses docker.md R2, so prefer (a).

### A3. Remind about mounted routes that are still `mockFirst`

- Today: `AC-CONTRACT-01` skips `mockFirst` endpoints. That is a decision, not a bug: `docs/specs/api-contract.md:14` allows the mark when the api shape does not match yet, and D-006 accepts this for `timeline`. The mark goes when the endpoint's spec ships.
- Gap: nothing fails if an agent builds a new route and leaves the mark. Then no check compares its shape with the contract.
- Do: fail when a mounted route is `mockFirst`, except the endpoints in a list that can only shrink. Today only `timeline` needs an entry. `mock-first-known.json` already names it, but that list has another meaning (no spec), so decide whether one list can serve both.
- Also: shape tests (`AC-CONTRACT-02` to `06`) are written by hand per endpoint. Fail when a real endpoint with a response schema has none. `route.md:8` already asks route tests to parse success bodies, and `timeline.spec.ts` does not.
- Process: the contract acceptance test is not locked yet, and `test-architecture.md` plans to lock it. A new test there needs an AC ID in the spec.

### A4. Ban the shortcuts, and show the replacement

- Why: Poehnelt ran 212 agent migrations (https://justin.poehnelt.com/posts/finishing-agent-migrations-ast-grep/). On real code, 8 runs per setup: no help finished 0 of 8, with 10.1 shortcuts per run, rules alone 8 of 8 with 16.4, rules plus a skill with old and new code 8 of 8 with 2.0. Most of the extra shortcuts under rules alone came from one of three targets. These were migrations, not new endpoints.
- The first three candidates exist as prose (`route.md:7,9,10`, `service.md:8`), and `api/.oxlintrc.json` enforces none. No candidate fires on current `api/src` code.
- Candidate lint rules for `api/` (inference, keep only those seen in a real run or trial): `c.req.json()` outside `readJsonBody`; `@/infra/*` imported in a route or service; a `default` in a failure switch without `assertNever`; a `catch` that returns a success or an empty value; a disable comment without a reason.
- Avoid false alarms: repositories may import `@/infra/errors.js`, and a `catch` that returns `failure(...)` is correct (`readJsonBody.ts`, `accessToken.ts`, `accountRepository.ts`). The `@/infra/*` rule must also match relative imports.
- Each rule gets a test that proves it fires, and its message names the replacement or the reference file.

### A5. Trial: is the api generator needed?

- Three setups on the same new endpoint, from clean copies: (1) checks only, (2) checks plus a reference slice, (3) checks plus a generator prototype for that one endpoint. 5 runs per setup and model (Haiku, Sonnet). That is 30 runs, so estimate the cost first.
- Why 5: Laravel saw the same eval move from 7/19 to 17/19 tests on a plain rerun (https://laravel.com/blog/which-ai-model-is-best-for-laravel). Our blind trials had one run per cell.
- Count: check green, shortcuts in the diff, ways per block, tokens, invented flags. Do not judge by pass rate alone. In the benchmarks in R75, tool changes mostly moved cost and path.
- Decide: if (2) equals (3) on shortcuts and ways per block, do not build A6. Keep the checks and the reference slice.

### A6. If it is built: generate the wiring, not the SQL (inference)

| Part | Generate? |
|---|---|
| Route: method, path, body reading, success response | yes, `.gen.ts` |
| Route: validation rules and messages | no, they stay in an api schema by hand (A1) |
| Route: failure-to-status mapping | open, see below |
| Contract shape test per endpoint | yes, named `.gen.spec.ts` so that Vitest finds it. Needs a hand-written setup for endpoints that require an account or session |
| Route registration | yes, one generated registry that `app.ts` mounts |
| Service, port type, in-memory fake | open: a create-once file breaks the rule "never touches a hand file". Alternative: print them in `Next:` as examples |
| Shared repository suite (fake and SQL, decision 8) | yes, the runner; cases by hand |
| SQL adapter, migration | no: the contract does not contain the query |

Open question: the contract has no failure types, so the status mapping needs a source. Either add failures to the contract entry, or keep the switch by hand.

### A7. Small points for the existing CLI

- Count invented flags and commands in trials. LangChain counts "Made-up commands or flags" (https://github.com/langchain-ai/langsmith-cli/blob/main/evals/README.md) and added hidden aliases for names agents guessed (https://langchain.com/blog/building-a-cli-for-coding-agents).
- When a missing input is a real decision, refuse and name the flags. Do not pick a default. `drizzle-kit generate` asked "created or renamed", and the agent wrote the migration by hand (https://forum.cursor.com/t/cursor-cant-deal-with-drizzle-db-generate/153421).
- Laravel's official guideline text, not found in the 2026-12-18 scan, is in https://github.com/laravel/boost/blob/main/.ai/laravel/core.blade.php.
- Catalog text, examples and "did you mean" may become unnecessary with better models (R78, opinion and small tests). Test without them at a major model release, and delete what makes no difference.
