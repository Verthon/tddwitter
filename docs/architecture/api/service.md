# Service

Purpose: run one use case. Take typed input, call ports and model functions, return a `Result`.

## Rules

- `createXService(deps)` returns an object with one async method per use case.
- `deps` holds ports (repositories) and capabilities as functions (`hashPassword`). Never import `@/infra/*` here.
- Public methods take the parsed type (`RegisterInput`), never `unknown`. The route has already checked the request with the schema ([route.md](route.md)), so the service does not parse it again. The schema and its type live in `<useCase>/<useCase>Validation.ts` or `<useCase>Schema.ts`.
- Rules that need data (email taken, post exists) stay in the service and return a `Result` failure. Uniqueness is decided by the database constraint when the row is saved, never by a lookup before it: two requests can both find the value free.
- Business rules live in `model/` functions, so the service only orchestrates.
- Unit-test services with in-memory repositories and fake capabilities.

## Pattern

```ts
type RegisterDeps = {
  repository: AccountRepository;
  hashPassword: (password: string) => Promise<string>;
};

export const createRegisterService = (deps: RegisterDeps) => ({
  async register({ username, email, password }: RegisterInput) { /* hash → save → Result */ },
});
```

Reference: `api/src/auth/register/registerService.ts`.
