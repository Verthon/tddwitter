# Web errors

Purpose: one way to show a failure, so no feature invents its own and none fails silently. Why: D-018, D-023.

## Rules

| # | What fails | What the user sees | Checked by |
|---|---|---|---|
| 1 | A query, nothing on screen yet | `PageErrorBoundary` in the page area, with "Try again". The navigation stays | AC-WEBERRORS-10, 11. That a new page has the boundary: not checked |
| 2 | A query, older data on screen | The old data stays, with one small message from `QueryCache.onError` | AC-WEBERRORS-13 |
| 3 | The next page of a list | The list stays, with a message and "Try again" at its end. Nothing is asked again on its own | AC-WEBERRORS-14, `Timeline.browser.spec.tsx` |
| 4 | A page for one thing that does not exist (404) | A message in place, such as "Post not found", without "Try again". Its query opts out of rules 1 and 2 for a 404, so a loaded page that is gone also says so | AC-WEBERRORS-12, `postRefresh.browser.spec.tsx` |
| 5 | A query that only adds detail to a page (`detailQuery` in `web/src/api/queryClient.ts`), such as like counts and `/me` | The page stays. One small message for a 5xx or network failure, nothing for a 4xx | AC-WEBERRORS-15, `Timeline.browser.spec.tsx` |
| 6 | A mutation with a form | A message at the form. The input is kept and the same button tries again | AC-WEBERRORS-01 to 06. For a new form: not checked |
| 7 | A mutation without a form, such as a like | A message next to the control, which stays as it was | AC-WEBERRORS-07 to 09. For a new control: not checked |
| 8 | A mutation (rules 6 and 7) | The text comes from `errorMessageKey(error)`, which maps the api's code to a translation. A code without its own text gets the general text. Reads use the fixed texts of rules 1 to 5 | AC-WEBERRORS-01, 04, `errorMessageKey.unit.spec.ts` |
| 9 | Any | No `error.message` on screen or in a condition. Decide on the code or the status | oxlint `house/no-error-message`. A `.catch((err) => …)` callback: not checked |
| 10 | Any | No `onError` in a hook or in `useQuery` and `useMutation` | oxlint `blocks/no-hook-on-error`, `house/no-inline-on-error` |

Being offline is a failure like any other for rules 6 to 8: [data-layer.md](data-layer.md), rule 9.

The same small message is never on screen twice. Reference: `web/src/timeline/`.
