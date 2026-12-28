import { errorBodySchema } from "@tddwitter/contract/auth";
import { endpoints } from "@tddwitter/contract/endpoints";
import { contractIssues } from "@tddwitter/contract/exact";
import { describe, expect, it } from "vitest";

import { createApp } from "@/app.js";
import { passwordHasher } from "@/auth/password/passwordHasher.js";
import { createRegisterService } from "@/auth/register/registerService.js";
import { createInMemoryAccountRepository } from "@/auth/repository/inMemoryAccountRepository.js";
import { createInMemorySessionRepository } from "@/auth/repository/inMemorySessionRepository.js";
import { createSessionService } from "@/auth/session/sessionService.js";
import { createInMemoryTimelineRepository } from "@/timeline/list/repository.js";
import { createTimelineService } from "@/timeline/list/timelineService.js";

const CREDENTIALS = { email: "user@example.com", password: "correct-horse-battery" };
const NEW_ACCOUNT = { username: "user", ...CREDENTIALS };

const setup = () => {
  const accountRepository = createInMemoryAccountRepository();
  return createApp({
    registerService: createRegisterService({
      repository: accountRepository,
      hashPassword: passwordHasher.hash,
    }),
    sessionService: createSessionService({
      accountRepository,
      sessionRepository: createInMemorySessionRepository(),
      verifyPassword: passwordHasher.verify,
    }),
    timelineService: createTimelineService({ repository: createInMemoryTimelineRepository([]) }),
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
  await send(app, endpoints.register, { body: NEW_ACCOUNT });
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

    const res = await send(app, endpoints.register, { body: NEW_ACCOUNT });

    expect(res.status).toBe(201);
    expect(contractIssues(endpoints.register.response, await res.json())).toEqual([]);
  });

  it("AC-CONTRACT-03: a successful login matches the login schema", async () => {
    const app = setup();
    await send(app, endpoints.register, { body: NEW_ACCOUNT });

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

  it("AC-CONTRACT-05: logging out answers without a body", async () => {
    const { app, cookie } = await loggedIn();

    const res = await send(app, endpoints.logout, { cookie });

    expect(res.status).toBe(204);
    expect(await res.text()).toBe("");
  });

  it("AC-CONTRACT-05: there is no separate address to renew a login", async () => {
    const { app, cookie } = await loggedIn();

    const res = await send(app, { method: "POST", path: "/api/auth/refresh" }, { cookie });

    expect(Object.keys(endpoints)).not.toContain("refresh");
    expect(res.status).toBe(404);
    expect(contractIssues(errorBodySchema, await res.json())).toEqual([]);
  });

  it("AC-CONTRACT-06: a refused login matches the error body schema", async () => {
    const app = setup();
    await send(app, endpoints.register, { body: NEW_ACCOUNT });

    const res = await send(app, endpoints.login, { body: { ...CREDENTIALS, password: "wrong-password-123" } });

    expect(res.status).toBe(401);
    expect(contractIssues(errorBodySchema, await res.json())).toEqual([]);
  });
});
