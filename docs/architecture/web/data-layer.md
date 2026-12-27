# Web data layer

Purpose: one way to call the api, cache the answer and refresh it. `pnpm gen` writes the first version of each block in this shape. How services use the contract: [web/AGENTS.md](../../../web/AGENTS.md), "Api contract". Why: D-017.

## Rules

| # | Rule | Checked by |
|---|---|---|
| 1 | Every request goes through `apiFetch` (`web/src/api/apiFetch.ts`), never plain `fetch`. It throws a `FetchError` with the status on any non-2xx answer | oxlint `no-restricted-globals` |
| 2 | Each endpoint has its own `<endpoint>Query.ts` or `<endpoint>Mutation.ts` in `<slice>/queries/`. The key stays next to its `queryFn` | not checked |
| 3 | A slice shares one root key, `queries/<slice>Keys.ts`. Another slice imports it through `public/<slice>Keys.ts` | import path: dependency-cruiser `slice-through-public`. Key shape: not checked |
| 4 | Retry is one rule in `web/src/api/queryClient.ts`: never for a 4xx or a broken contract, up to 3 times for a 5xx or a network error. No `retry` in a query or hook | oxlint `blocks/no-local-retry` |
| 5 | `staleTime` has a default in the `QueryClient`. A query sets its own only when its data needs it | not checked |
| 6 | A mutation refreshes the data it changes: its `useX` hook invalidates the affected queries in `onSuccess`. Use `setQueryData` only when the response is the complete new state, as for a like | not checked |
| 7 | No optimistic updates by default: the screen changes after the api answers | not checked |

## Known deviations

`core/auth` still has the old shape: `authService.ts` uses plain `fetch`, `authQueries.ts` keeps all queries in one object and sets `retry: false`. The files are exempt in `web/.oxlintrc.json`. Do not copy them.

Reference: `web/src/engagement/`.
