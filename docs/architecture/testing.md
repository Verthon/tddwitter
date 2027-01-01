# Testing

Purpose: where tests live and what they run against. Acceptance tests and locks: [docs/specs/README.md](../specs/README.md). Why: D-020, D-021, D-025, D-031.

| # | Rule | Checked by |
|---|---|---|
| 1 | Api unit and acceptance tests run on in-memory repositories. SQL adapters are tested on real Postgres with `pnpm test:db` | `test-db` in CI, required to merge. `pnpm check` does not run it |
| 2 | One shared suite per repository runs against both the in-memory and the SQL adapter, so a fake that behaves unlike Postgres fails | **not built**: only the SQL adapters have a suite |
| 3 | Web tests sit next to the code they test. Locked acceptance tests stay in `__tests__/` | paths of locked tests: `scripts/check-locks.mjs`. The rest: not checked, and `engagement` deviates |
| 4 | Default MSW handlers answer with success. A test adds its failure with `worker.use(mockEndpoint(...))` | not checked |
| 5 | State in `mocks/` comes from `createMockStore`, which resets after each test | `pnpm --filter web check:mocks` |
| 6 | A browser test never sends a real request, and a failure recorded in one test never reaches the next | `web/src/test/failures.browser.spec.ts` |
| 7 | A test that holds a reply uses `untilTestEnds()`, never `delay('infinite')` | `scripts/check-escapes.mjs` |
| 8 | The assembled app (web server, api, migrations, Postgres) passes a real register, login and logout with `pnpm smoke`. The api restarts after the login, so data kept only in memory fails. It covers wiring only: a behaviour belongs in an acceptance test | `smoke` in CI. `pnpm check` does not run it |
| 9 | When a browser test ends, keyboard focus reaches no element that is hidden or off the screen. Put `inert` on closed UI that stays in the page. Not covered: UI that no test renders, content inside scroll containers, and elements covered by others | `web/src/test/focusGuard.ts`, run after each browser test |

After a change to a SQL repository or a migration, run `pnpm test:db` as well as `pnpm check`.

After a change to a Dockerfile, a compose file, the nginx config or `api/src/index.ts`, run `pnpm smoke`. It uses its own database and port and does not touch the dev stack.
