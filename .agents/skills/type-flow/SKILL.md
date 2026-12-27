---
name: type-flow
description: Rules for how types flow through web/ (contract schema to api type, select mapper to FE model, model to component props) and the log of every breach. Use when writing or changing types, component props, select mappers, services, queries, MSW handlers or fixtures in web/src, and whenever a breach of these rules is fixed or pointed out.
---

# Type flow in `web/`

One hand-written shape per api response. Everything else is inferred or derived from it. Decision D-012 in `docs/decision-log.md`.

## Rules

1. **The contract schema is the only hand-written api shape.** Api types are `z.infer`/`z.input` of a schema in `@tddwitter/contract`. Builders annotate their return with that api type: this checks the fixture, it is not a duplicate.
   Before: `export interface UserResponse { id: string; userName: string }` in `core/auth/types.ts`.
   After: `export type Account = z.infer<typeof accountSchema>;` in `contract/src/auth.ts`, and `buildAccount = (overrides: Partial<Account> = {}): Account => ...`.
2. **The FE model is the return type of the select mapper.** No separately declared model type.
   Before: `interface UseUserReturn { data?: User }` and the mapping done inside `useUser`.
   After: `const toUser = (user: UserResponse) => ({ userName: user.userName, ... })`, `type User = ReturnType<typeof toUser>`, `select: toUser` in `userQueries.current()`.
3. **Slice components take data props from the model with `Pick`.** Callbacks and UI flags (`onClick`, `variant`) may be declared and intersected: `Pick<Model, 'id'> & { onSelect: () => void }`.
   Before: `interface TimelineItemProps { id: string; avatar: string; username: string; content: string }`.
   After: `type TimelineItemProps = Pick<TimelineItemModel, 'id' | 'avatar' | 'username' | 'content'>`.
4. **Shared UI (`src/ui`) declares its own props.** It never imports slice code or contract types. The UI component and the data change for different reasons (Pocock, "Deriving vs Decoupling").
   Before: `type AvatarProps = Pick<TimelineItem, 'avatar' | 'username'>` in `ui/avatar`.
   After: `type AvatarProps = { src?: string; alt: string; size?: number }`.
5. **No built-in `Omit`.** It accepts keys that are not in the type (TypeScript #30825). Use `StrictOmit` from `src/types/utilityTypes.ts`.
   Before: `props: Omit<BaseField.Root.Props, 'className'>`.
   After: `props: StrictOmit<BaseField.Root.Props, 'className'>`.
6. **One level of derivation from the FE model.** No chains.
   Before: `Pick<StrictOmit<ReturnType<typeof toUser>, 'avatarUrl'>, 'userName'>`.
   After: `type User = ReturnType<typeof toUser>` once, then `Pick<User, 'userName'>`.
7. **Do not annotate mapper return types.** `isolatedDeclarations`, `explicit-function-return-type` and `explicit-module-boundary-types` stay off in web: each forces a hand-written return type on `toUser`, which brings back the declared model that rule 2 removes.
   Before: `const toUser = (user: UserResponse): User => ...` with `User` written by hand.
   After: `const toUser = (user: UserResponse) => ...`.

## What checks what

| Rule | Checked by |
|---|---|
| 1 contract imports only in services, queries, mocks, tests, test setup | dependency-cruiser `contract-only-in-data-layer` (`pnpm --filter web check:deps`) |
| 1 no hand-written api shape | review: no tool sees a duplicated shape |
| 2, 3, 6, 7 | review and agent self-check: no tool |
| 4 `src/ui` imports no slice and no contract | dependency-cruiser `ui-not-to-slices`, `contract-only-in-data-layer` |
| 5 | oxlint `typescript/no-restricted-types`, then `tsc` checks the `StrictOmit` keys |
| slices import each other only through `<slice>/public/` | dependency-cruiser `slice-through-public` |
| `src/core` is the platform layer: any slice may import it, it imports no slice | dependency-cruiser `core-not-to-slices` |

Mock bans (`msw`, `mocks/`) stay in oxlint `no-restricted-imports` (D-011). Do not add them to dependency-cruiser.

Known violations sit in `web/.dependency-cruiser-known-violations.json`. Do not add to it by hand or by `--baseline` to make a new breach pass. Fix the breach, or log it as an exception and ask the maintainer. After fixing a known violation, run `pnpm --filter web exec depcruise src --config .dependency-cruiser.cjs --baseline --baseline-mode shrink-only`.

## Known exceptions

Composer, engagement and timeline have no contract schema yet (`mockFirst: true`), and neither does `currentUser` in auth. Their `types.ts` hold hand-written api shapes until each spec adds the schema. Do not copy this pattern into new code.

## Log

Append to `docs/logs/type-flow.md` whenever you fix a breach of these rules, are told about one, or catch one in your own change before finishing. Also log an exception you believe is justified, with the reason. Use the entry format at the top of that file. Log one entry per breach, and fill every field.
