# Repository

Purpose: port for loading and saving one kind of data. Services depend on the port, never on postgres.

## Rules

- Declare the port as an explicit type next to the adapters. Compose it from `@/common/repository/Repository.js` (`FindById`, `Save`, `FindAllCursorBased`) when they fit.
- SQL adapter: `createSQLXRepository(sql: Sql): XRepository`. postgres.js tagged templates only, never string concatenation. Map snake_case rows to domain types in one `toX(row)` function.
- In-memory adapter: `createInMemoryXRepository(seed?)` in its own file, ending in `satisfies XRepository`. It must enforce the same constraints the database enforces (e.g. unique email), or tests pass against a fake the database would reject. A rule about another table, such as "the account exists", is out of its reach: the `test:db` spec covers it.
- Expected outcomes (not found, duplicate) are `Result` failures with a tagged `type`.
- Infrastructure failures (connection lost, query error, anything unexpected) are thrown, not returned. When you catch a driver error to translate an expected case (unique violation → `DUPLICATE_EMAIL`), rethrow everything else. No `DATABASE_ERROR` results.

## Pattern

```ts
export type TimelineItemRepository = FindAllCursorBased<TimelineItem, TimelineCursorParams>;

export const createSQLTimelineRepository = (sql: Sql): TimelineItemRepository => ({
  async findAllCursorBased({ createdAt, limit, publicId }) { /* … */ },
});
```

Reference: `api/src/auth/repository/accountRepository.ts` and `inMemoryAccountRepository.ts`.

Known deviation: `api/src/timeline/list/repository.ts` holds both adapters in one file and maps rows inline. Don't copy it.

What the adapters are tested against: [testing.md](../testing.md). Why: D-020.
