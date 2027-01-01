# Web data layer

Purpose: one way to call the api, cache the answer and refresh it. `pnpm gen` writes the first version of each block in this shape. How services use the contract: [web/AGENTS.md](../../../web/AGENTS.md), "Api contract". Why: D-017.

## Rules

| # | Rule | Checked by |
|---|---|---|
| 1 | Every request goes through `apiFetch` (`web/src/api/apiFetch.ts`), never plain `fetch`. It throws a `FetchError` with the status on any non-2xx answer | oxlint `no-restricted-globals` |
| 2 | Each endpoint has its own `<endpoint>Query.ts` or `<endpoint>Mutation.ts` in `<slice>/queries/`. The key stays next to its `queryFn` | oxlint `@tanstack/query/prefer-query-options` for inline queries. Mutations and file names: not checked |
| 3 | A slice shares one root key, `queries/<slice>Keys.ts`. Another slice imports it through `public/<slice>Keys.ts` | import path: dependency-cruiser `slice-through-public`. Key shape: not checked |
| 4 | Retry is one rule in `web/src/api/queryClient.ts`: never for a 4xx or a broken contract, up to 3 times for a 5xx or a network error. No `retry` in a query or hook | oxlint `blocks/no-local-retry` |
| 5 | `staleTime` has a default in the `QueryClient`. A query sets its own only when its data needs it | not checked |
| 6 | A mutation refreshes the data it changes: its `useX` hook invalidates the affected queries in `onSuccess`. Use `setQueryData` only when the response is the complete new state, as for a like | not checked |
| 7 | No optimistic updates by default: the screen changes after the api answers | not checked |
| 8 | Cached data belongs to one account. Login, register and logout stop running queries and drop everything cached, also likes and posts. Queries a page still shows are reset and ask the api again, because removing them would leave the old data on screen. Login and register then store the account from their answer as the `/me` data | AC-SIGNEDIN-02, 03, 10 to 13, 16 |
| 9 | Mutations run without asking whether the browser is online, so an offline action fails at once and is not sent later. This is one default, `networkMode: 'always'`, in `web/src/api/queryClient.ts`. No `networkMode` elsewhere, and none for queries: `always` would stop their refetch after reconnecting | oxlint `blocks/no-local-network-mode`, AC-WEBERRORS-16 to 18. The lint rule is off in `web/src/api/`, so another `networkMode` there, also one for queries: not checked |
| 10 | A redirect after a mutation goes into the `mutate` call: `mutate(body, { onSuccess: () => void navigate('/') })`. The library skips that callback when the component is gone, so a person who opened another page stays there. Cache work goes into the `useMutation` options, which always run. No `navigate` after an `await`, in `.then` or in a timer. `useRequireLogin` is the exception: it is not a mutation and checks that its component is still there | oxlint `house/no-late-navigate`, AC-SIGNEDIN-14 to 16. A `navigate` passed to another function: not checked |

Reference: `web/src/engagement/`.
