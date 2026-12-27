# Web errors

Purpose: one way to show a failure, so no feature invents its own and none fails silently. Why: D-018.

## Rules

| # | What fails | What the user sees | State | Checked by |
|---|---|---|---|---|
| 1 | A query, 5xx or network, nothing on screen yet | The page area's error boundary, with Retry | **not built** | nothing |
| 2 | A query, 5xx or network, older data on screen | The old data stays, with one toast from `QueryCache.onError` | **not built** | nothing |
| 3 | A query, 4xx | A message in place, such as "Post not found". No retry | partly: post detail and timeline show the technical `error.message` | nothing |
| 4 | A mutation | An error at the form, with Retry. The input is kept | **only login**, without a Retry button. Register, publish and like fail silently | nothing |
| 5 | Any | No `onError` in a hook or in `useQuery` and `useMutation` | built, `useRegister.ts` is exempt | oxlint `blocks/no-hook-on-error`, `house/no-inline-on-error` |

Rule 5 removes the local way to handle errors, and rules 1 and 2 are its replacement. Until they exist, a component must read `isError` or `error` itself, or the failure is silent.

Never branch on an error's text. Known deviations: `useAuth.ts` and `useLogin.ts` compare `error.message`.

## Not decided

- Where a failed action without a form, such as a like, shows its message.
- How an error code becomes a translated text.

`docs/tasks/auth.md`, slice 0b, builds this page and settles both.
