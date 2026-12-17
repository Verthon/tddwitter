import { errorBodySchema } from "@tddwitter/contract/auth";
import { endpoints } from "@tddwitter/contract/endpoints";
import { contractIssues } from "@tddwitter/contract/exact";
import { describe, expect, it } from "vitest";

import { createApp } from "@/app.js";
import { passwordHasher } from "@/auth/password/passwordHasher.js";
import { createRegisterService } from "@/auth/register/registerService.js";
import { createInMemoryAccountRepository } from "@/auth/repository/inMemoryAccountRepository.js";
import { createInMemoryRefreshTokenRepository } from "@/auth/repository/inMemoryRefreshTokenRepository.js";
import { createSessionService } from "@/auth/session/sessionService.js";
import { createInMemoryTimelineRepository } from "@/timeline/list/repository.js";
import { createTimelineService } from "@/timeline/list/timelineService.js";

const JWT_SECRET = "contract-test-secret-of-at-least-32-chars";
const CREDENTIALS = { email: "user@example.com", password: "correct-horse-battery" };

const setup = () => {
  const accountRepository = createInMemoryAccountRepository();
  return createApp({
    registerService: createRegisterService({
      repository: accountRepository,
      hashPassword: passwordHasher.hash,
    }),
    sessionService: createSessionService({
      accountRepository,
      refreshTokenRepository: createInMemoryRefreshTokenRepository(),
      verifyPassword: passwordHasher.verify,
      jwtSecret: JWT_SECRET,
    }),
    timelineService: createTimelineService({ repository: createInMemoryTimelineRepository([]) }),
    jwtSecret: JWT_SECRET,
  });
};

type App = ReturnType<typeof setup>;

const send = (app: App, endpoint: { method: string; path: string }, init: { body?: unknown; cookie?: string } = {}) =>
  app.request(endpoint.path, {
    method: endpoint.method,
    headers: {
      "Content-Type": "application/json",
      ...(init.cookie ? { Cookie: init.cookie } : {}),
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });

const cookiesOf = (res: Response) =>
  res.headers
    .getSetCookie()
    .map((cookie) => cookie.split(";")[0])
    .join("; ");

const loggedIn = async () => {
  const app = setup();
  await send(app, endpoints.register, { body: CREDENTIALS });
  const login = await send(app, endpoints.login, { body: CREDENTIALS });
  return { app, cookie: cookiesOf(login) };
};

describe("Serve every listed endpoint", () => {
  it("AC-CONTRACT-01: every endpoint that is not mock-first has a route with its method and path", () => {
    const app = setup();
    const mounted = new Set(app.routes.map((route) => `${route.method} ${route.path}`));

    const missing = Object.entries(endpoints)
      .filter(([, endpoint]) => !("mockFirst" in endpoint && endpoint.mockFirst))
      .filter(([, endpoint]) => !mounted.has(`${endpoint.method} ${endpoint.path}`))
      .map(([name, endpoint]) => `${name}: ${endpoint.method} ${endpoint.path}`);

    expect(missing).toStrictEqual([]);
  });
});

describe("Answer in the contract shape", () => {
  it("AC-CONTRACT-02: a new account matches the register schema", async () => {
    const app = setup();

    const res = await send(app, endpoints.register, { body: CREDENTIALS });

    expect(res.status).toBe(201);
    expect(contractIssues(endpoints.register.response, await res.json())).toEqual([]);
  });

  it("AC-CONTRACT-03: a successful login matches the login schema", async () => {
    const app = setup();
    await send(app, endpoints.register, { body: CREDENTIALS });

    const res = await send(app, endpoints.login, { body: CREDENTIALS });

    expect(res.status).toBe(200);
    expect(contractIssues(endpoints.login.response, await res.json())).toEqual([]);
  });

  it("AC-CONTRACT-04: the current account matches the me schema", async () => {
    const { app, cookie } = await loggedIn();

    const res = await send(app, endpoints.me, { cookie });

    expect(res.status).toBe(200);
    expect(contractIssues(endpoints.me.response, await res.json())).toEqual([]);
  });

  it("AC-CONTRACT-05: refreshing and logging out answer without a body", async () => {
    const { app, cookie } = await loggedIn();

    const refresh = await send(app, endpoints.refresh, { cookie });
    const logout = await send(app, endpoints.logout, { cookie: cookiesOf(refresh) });

    expect(refresh.status).toBe(204);
    expect(await refresh.text()).toBe("");
    expect(logout.status).toBe(204);
    expect(await logout.text()).toBe("");
  });

  it("AC-CONTRACT-06: a refused login matches the error body schema", async () => {
    const app = setup();
    await send(app, endpoints.register, { body: CREDENTIALS });

    const res = await send(app, endpoints.login, { body: { ...CREDENTIALS, password: "wrong-password-123" } });

    expect(res.status).toBe(401);
    expect(contractIssues(errorBodySchema, await res.json())).toEqual([]);
  });
});
