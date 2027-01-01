import { describe, expect, it, vi } from "vitest";

import { createApp } from "@/app.js";
import { createInMemoryTimelineRepository } from "@/timeline/list/repository.js";
import { createTimelineService } from "@/timeline/list/timelineService.js";
import { passwordHasher } from "../password/passwordHasher.js";
import { createRegisterService } from "../register/registerService.js";
import { createInMemoryAccountRepository } from "../repository/inMemoryAccountRepository.js";
import { createInMemorySessionRepository } from "../repository/inMemorySessionRepository.js";
import type { SessionRepository } from "../repository/sessionRepository.js";
import { createSessionService } from "../session/sessionService.js";

const ANNA = { username: "Anna_1", email: "anna@example.com", password: "correct horse battery" };
const BEN = { username: "ben", email: "ben@example.com", password: "another horse battery" };

const USERNAME_RULE = "Username must be 3 to 15 characters: letters a-z, numbers and _";

const setup = (sessionRepository: SessionRepository = createInMemorySessionRepository()) => {
  const accountRepository = createInMemoryAccountRepository();
  return createApp({
    registerService: createRegisterService({
      repository: accountRepository,
      hashPassword: passwordHasher.hash,
    }),
    sessionService: createSessionService({
      accountRepository,
      sessionRepository,
      verifyPassword: passwordHasher.verify,
    }),
    timelineService: createTimelineService({ repository: createInMemoryTimelineRepository([]) }),
  });
};

type App = ReturnType<typeof setup>;

const post = (app: App, path: string, body: unknown, cookie?: string) =>
  app.request(path, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) },
    body: JSON.stringify(body),
  });

const register = (app: App, body: unknown, cookie?: string) =>
  post(app, "/api/auth/register", body, cookie);

const login = (app: App, { email, password }: { email: string; password: string }) =>
  post(app, "/api/auth/login", { email, password });

const me = (app: App, cookie: string) =>
  app.request("/api/auth/me", { headers: { Cookie: cookie } });

const cookieOf = (res: Response) => res.headers.getSetCookie()[0]?.split(";")[0] ?? "";

const registered = async (app: App, body: unknown, cookie?: string) => {
  const res = await register(app, body, cookie);
  expect(res.status).toBe(201);
  return cookieOf(res);
};

const expectRefused = async (res: Response, status: number, code: string, en: unknown = expect.stringMatching(/\S/)) => {
  expect(res.status).toBe(status);
  expect(await res.json()).toStrictEqual({ error: { code, en } });
  expect(res.headers.getSetCookie()).toStrictEqual([]);
};

const expectInvalid = async (body: unknown, message: string) =>
  expectRefused(await register(setup(), body), 400, "VALIDATION_FAILED", message);

describe("Register", () => {
  it("AC-REGISTER-01: a new user is logged in straight away", async () => {
    const app = setup();

    const res = await register(app, ANNA);

    expect(res.status).toBe(201);
    const account: unknown = await res.json();
    expect(account).toStrictEqual({ id: expect.any(Number), username: ANNA.username, email: ANNA.email });
    expect(res.headers.getSetCookie()).toHaveLength(1);
    const [pair, ...attributes] = (res.headers.getSetCookie()[0] ?? "").split("; ");
    expect(pair).toMatch(/^__Host-session=[A-Za-z0-9_-]{43}$/);
    expect(attributes.toSorted()).toStrictEqual(
      ["HttpOnly", "Max-Age=7776000", "Path=/", "SameSite=Strict", "Secure"],
    );
    const current = await me(app, cookieOf(res));
    expect(current.status).toBe(200);
    expect(await current.json()).toStrictEqual(account);
  });

  it("AC-REGISTER-02: a username that is taken is refused and the email stays free", async () => {
    const app = setup();
    await registered(app, ANNA);

    await expectRefused(await register(app, { ...BEN, username: ANNA.username }), 409, "USERNAME_TAKEN");

    await registered(app, BEN);
  });

  it("AC-REGISTER-02: a username that differs only in case is the same username", async () => {
    const app = setup();
    await registered(app, ANNA);

    await expectRefused(await register(app, { ...BEN, username: "aNNA_1" }), 409, "USERNAME_TAKEN");
  });

  it("AC-REGISTER-03: an email that is taken is refused and the username stays free", async () => {
    const app = setup();
    await registered(app, ANNA);

    await expectRefused(await register(app, { ...BEN, email: ANNA.email }), 409, "EMAIL_TAKEN");

    await registered(app, BEN);
  });

  it("AC-REGISTER-03: an email that differs only in case is the same email", async () => {
    const app = setup();
    await registered(app, { ...ANNA, email: "Anna@Example.com" });

    await expectRefused(await register(app, { ...BEN, email: "aNNA@example.COM" }), 409, "EMAIL_TAKEN");
  });

  it("AC-REGISTER-04: only one of two visitors gets a username both want at the same moment", async () => {
    const app = setup();

    const answers = await Promise.all([
      register(app, ANNA),
      register(app, { ...BEN, username: ANNA.username }),
    ]);

    expect(answers.map((res) => res.status).toSorted((a, b) => a - b)).toStrictEqual([201, 409]);
    const refused = answers.find((res) => res.status === 409);
    await expectRefused(refused ?? new Response(), 409, "USERNAME_TAKEN");
  });

  it("AC-REGISTER-05: a missing username is refused", async () => {
    await expectInvalid({ email: ANNA.email, password: ANNA.password }, USERNAME_RULE);
  });

  it("AC-REGISTER-05: a username of 2 characters is refused", async () => {
    await expectInvalid({ ...ANNA, username: "an" }, USERNAME_RULE);
  });

  it("AC-REGISTER-05: a username of 16 characters is refused", async () => {
    await expectInvalid({ ...ANNA, username: "a".repeat(16) }, USERNAME_RULE);
  });

  it("AC-REGISTER-05: a username with a dash is refused", async () => {
    await expectInvalid({ ...ANNA, username: "anna-1" }, USERNAME_RULE);
  });

  it("AC-REGISTER-05: a username with a space around it is refused, not trimmed", async () => {
    await expectInvalid({ ...ANNA, username: " anna" }, USERNAME_RULE);
  });

  it("AC-REGISTER-05: a username with a line break after it is refused", async () => {
    await expectInvalid({ ...ANNA, username: "anna\n" }, USERNAME_RULE);
  });

  it("AC-REGISTER-05: a username with a letter outside a-z is refused", async () => {
    await expectInvalid({ ...ANNA, username: "zażółć" }, USERNAME_RULE);
  });

  it("AC-REGISTER-05: a missing email is refused", async () => {
    await expectInvalid({ username: ANNA.username, password: ANNA.password }, "Invalid email format");
  });

  it("AC-REGISTER-05: a missing password is refused", async () => {
    await expectInvalid({ username: ANNA.username, email: ANNA.email }, "Password is required");
  });

  it("AC-REGISTER-05: a password of 14 characters is refused", async () => {
    await expectInvalid({ ...ANNA, password: "a".repeat(14) }, "Password must be at least 15 characters");
  });

  it("AC-REGISTER-06: usernames of 3 and of 15 characters are accepted", async () => {
    const app = setup();

    const shortest = await register(app, { ...ANNA, username: "A_1" });
    const longest = await register(app, { ...BEN, username: "Ben_from_Gdansk" });

    expect(shortest.status).toBe(201);
    expect(longest.status).toBe(201);
  });

  it("AC-REGISTER-07: a password of 15 plain characters counts exactly as typed, spaces included", async () => {
    const app = setup();
    const password = " abcdefghijklm ";
    expect(password).toHaveLength(15);

    await registered(app, { ...ANNA, password });

    expect((await login(app, { email: ANNA.email, password })).status).toBe(200);
    expect((await login(app, { email: ANNA.email, password: password.trim() })).status).toBe(401);
  });

  it("AC-REGISTER-08: a registration that is not sent as JSON creates no account", async () => {
    const app = setup();

    const res = await app.request("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "text/plain" },
      body: JSON.stringify(ANNA),
    });

    await expectRefused(res, 400, "MALFORMED_JSON");
    expect((await login(app, ANNA)).status).toBe(401);
  });

  it("AC-REGISTER-09: registering while logged in ends the old session", async () => {
    const app = setup();
    const annaSession = await registered(app, ANNA);

    const benSession = await registered(app, BEN, annaSession);

    expect((await me(app, annaSession)).status).toBe(401);
    expect(await (await me(app, benSession)).json()).toMatchObject({ email: BEN.email });
  });

  it("AC-REGISTER-09: a refused registration keeps the old session", async () => {
    const app = setup();
    const session = await registered(app, ANNA);

    await expectRefused(await register(app, { ...BEN, username: ANNA.username }, session), 409, "USERNAME_TAKEN");

    expect((await me(app, session)).status).toBe(200);
  });

  it("AC-REGISTER-10: an account whose first session could not be stored can log in later", async () => {
    const logError = vi.spyOn(console, "error").mockImplementation(() => {});
    const sessions = createInMemorySessionRepository();
    let isBroken = true;
    const app = setup({
      ...sessions,
      save: (session) =>
        isBroken ? Promise.reject(new Error("connection refused")) : sessions.save(session),
    });

    await expectRefused(await register(app, ANNA), 500, "INTERNAL_ERROR");
    logError.mockRestore();
    isBroken = false;

    expect((await login(app, ANNA)).status).toBe(200);
  });
});
