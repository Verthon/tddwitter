import { createHash } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createApp } from "@/app.js";
import { rejectWith } from "@/common/test-utils/http.js";
import { createInMemoryTimelineRepository } from "@/timeline/list/repository.js";
import { createTimelineService } from "@/timeline/list/timelineService.js";
import { passwordHasher } from "../password/passwordHasher.js";
import { createRegisterService } from "../register/registerService.js";
import type { AccountRepository } from "../repository/accountRepository.js";
import { createInMemoryAccountRepository } from "../repository/inMemoryAccountRepository.js";
import { createInMemorySessionRepository } from "../repository/inMemorySessionRepository.js";
import type { SessionRepository } from "../repository/sessionRepository.js";
import { createSessionService } from "../session/sessionService.js";

const SECOND = 1;
const DAY = 24 * 60 * 60 * SECOND;
const T0 = new Date("2026-01-01T12:00:00.000Z");

const SESSION_COOKIE = "__Host-session";
const SESSION_COOKIE_ATTRIBUTES = {
  "max-age": String(90 * DAY),
  path: "/",
  httponly: true,
  secure: true,
  samesite: "Strict",
};
const CLEARED_SESSION_COOKIE = {
  [SESSION_COOKIE]: {
    value: "",
    attributes: { ...SESSION_COOKIE_ATTRIBUTES, "max-age": "0" },
  },
};

const EMAIL = "user@example.com";
const PASSWORD = "correct-horse-battery";

const setup = ({
  accountRepository = createInMemoryAccountRepository(),
  sessionRepository = createInMemorySessionRepository(),
}: {
  accountRepository?: AccountRepository;
  sessionRepository?: SessionRepository;
} = {}) => {
  const registerService = createRegisterService({
    repository: accountRepository,
    hashPassword: passwordHasher.hash,
  });
  const sessionService = createSessionService({
    accountRepository,
    sessionRepository,
    verifyPassword: passwordHasher.verify,
  });
  const timelineService = createTimelineService({ repository: createInMemoryTimelineRepository([]) });
  const wholeApp = createApp({ registerService, sessionService, timelineService });
  const app = {
    request: (path: string, init?: RequestInit) => wholeApp.request(`/api/auth${path}`, init),
  };
  return { app };
};

type App = ReturnType<typeof setup>["app"];

const postJson = (app: App, path: string, body: unknown, cookie?: string) =>
  app.request(path, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: JSON.stringify(body),
  });

const logout = (app: App, cookie?: string) =>
  app.request("/logout", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(cookie ? { Cookie: cookie } : {}),
    },
  });

const getMe = (app: App, cookie?: string) =>
  app.request("/me", { headers: cookie ? { Cookie: cookie } : {} });

const register = async (app: App, email = EMAIL, password = PASSWORD) => {
  const username = email.split("@")[0];
  const res = await postJson(app, "/register", { username, email, password });
  expect(res.status).toBe(201);
  return (await res.json()) as { id: number; email: string };
};

const login = (app: App, email = EMAIL, password = PASSWORD, cookie?: string) =>
  postJson(app, "/login", { email, password }, cookie);

type ParsedCookie = {
  value: string;
  attributes: Record<string, string | true>;
};

const parseSetCookies = (res: Response): Record<string, ParsedCookie> =>
  Object.fromEntries(
    res.headers.getSetCookie().map((header) => {
      const [pair = "", ...rest] = header.split(";").map((part) => part.trim());
      const separator = pair.indexOf("=");
      const attributes = Object.fromEntries(
        rest.map((attribute) => {
          const index = attribute.indexOf("=");
          return index === -1
            ? [attribute.toLowerCase(), true]
            : [attribute.slice(0, index).toLowerCase(), attribute.slice(index + 1)];
        }),
      );
      return [pair.slice(0, separator), { value: pair.slice(separator + 1), attributes }];
    }),
  );

const sessionIdFrom = (res: Response) => parseSetCookies(res)[SESSION_COOKIE]?.value ?? "";

const cookieHeader = (sessionId: string) => `${SESSION_COOKIE}=${sessionId}`;

const startSession = async (app: App) => {
  const res = await login(app);
  expect(res.status).toBe(200);
  return cookieHeader(sessionIdFrom(res));
};

const expectSignedIn = async (app: App, cookie: string) => {
  const res = await getMe(app, cookie);
  expect(res.status).toBe(200);
  expect(await res.json()).toMatchObject({ email: EMAIL });
};

const expectSignedOut = async (app: App, cookie?: string) => {
  const res = await getMe(app, cookie);
  expect(res.status).toBe(401);
  expect(await res.json()).toStrictEqual(UNAUTHORIZED);
};

const advanceClockBy = (seconds: number) => {
  vi.setSystemTime(Date.now() + seconds * 1000);
};

const UNAUTHORIZED = { error: { code: "UNAUTHENTICATED", en: "Unauthorized" } };
const INVALID_CREDENTIALS = { error: { code: "INVALID_CREDENTIALS", en: "Invalid email or password" } };
const MALFORMED_JSON = { error: { code: "MALFORMED_JSON", en: "Malformed JSON body" } };
const GENERIC_ERROR = { error: { code: "INTERNAL_ERROR", en: "Something went wrong" } };

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(T0);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("Log in", () => {
  it("AC-LOGIN-01: correct credentials start a session and give back the account", async () => {
    const { app } = setup();
    const account = await register(app);

    const res = await login(app);

    expect(res.status).toBe(200);
    expect(await res.json()).toStrictEqual({ id: account.id, username: "user", email: EMAIL });
    expect(parseSetCookies(res)).toStrictEqual({
      [SESSION_COOKIE]: {
        value: expect.stringMatching(/^[A-Za-z0-9_-]{43}$/),
        attributes: SESSION_COOKIE_ATTRIBUTES,
      },
    });
  });

  it("AC-LOGIN-02: a wrong password is refused and no session starts", async () => {
    const { app } = setup();
    await register(app);

    const res = await login(app, EMAIL, "wrong-horse-battery");

    expect(res.status).toBe(401);
    expect(await res.json()).toStrictEqual(INVALID_CREDENTIALS);
    expect(res.headers.getSetCookie()).toStrictEqual([]);
  });

  it("AC-LOGIN-03: an unknown email is refused exactly like a wrong password", async () => {
    const { app } = setup();
    await register(app);

    const res = await login(app, "nobody@example.com", PASSWORD);

    expect(res.status).toBe(401);
    expect(await res.json()).toStrictEqual(INVALID_CREDENTIALS);
    expect(res.headers.getSetCookie()).toStrictEqual([]);
  });

  it("AC-LOGIN-04: a login without a password is refused", async () => {
    const { app } = setup();
    await register(app);

    const res = await postJson(app, "/login", { email: EMAIL });

    expect(res.status).toBe(400);
    expect(await res.json()).toStrictEqual({ error: { code: "VALIDATION_FAILED", en: "Password is required" } });
    expect(res.headers.getSetCookie()).toStrictEqual([]);
  });

  it("AC-LOGIN-04: a login with an empty password is refused", async () => {
    const { app } = setup();
    await register(app);

    const res = await postJson(app, "/login", { email: EMAIL, password: "" });

    expect(res.status).toBe(400);
    expect(await res.json()).toStrictEqual({ error: { code: "VALIDATION_FAILED", en: "Password is required" } });
    expect(res.headers.getSetCookie()).toStrictEqual([]);
  });

  it("AC-LOGIN-04: a password that is not text is refused", async () => {
    const { app } = setup();
    await register(app);

    const res = await postJson(app, "/login", { email: EMAIL, password: 123456789012 });

    expect(res.status).toBe(400);
    expect(await res.json()).toStrictEqual({ error: { code: "VALIDATION_FAILED", en: "Password is required" } });
    expect(res.headers.getSetCookie()).toStrictEqual([]);
  });

  it("AC-LOGIN-04: a password longer than 128 characters is refused", async () => {
    const { app } = setup();
    await register(app);

    const res = await postJson(app, "/login", { email: EMAIL, password: "a".repeat(129) });

    expect(res.status).toBe(400);
    expect(await res.json()).toStrictEqual({ error: { code: "VALIDATION_FAILED", en: "Password must be at most 128 characters" } });
    expect(res.headers.getSetCookie()).toStrictEqual([]);
  });

  it("AC-LOGIN-04: a login without an email is refused", async () => {
    const { app } = setup();
    await register(app);

    const res = await postJson(app, "/login", { password: PASSWORD });

    expect(res.status).toBe(400);
    expect(await res.json()).toStrictEqual({ error: { code: "VALIDATION_FAILED", en: "Invalid email format" } });
    expect(res.headers.getSetCookie()).toStrictEqual([]);
  });

  it("AC-LOGIN-04: a login with an empty email is refused", async () => {
    const { app } = setup();
    await register(app);

    const res = await postJson(app, "/login", { email: "", password: PASSWORD });

    expect(res.status).toBe(400);
    expect(await res.json()).toStrictEqual({ error: { code: "VALIDATION_FAILED", en: "Invalid email format" } });
    expect(res.headers.getSetCookie()).toStrictEqual([]);
  });

  it("AC-LOGIN-04: an email that is not text is refused", async () => {
    const { app } = setup();
    await register(app);

    const res = await postJson(app, "/login", { email: 42, password: PASSWORD });

    expect(res.status).toBe(400);
    expect(await res.json()).toStrictEqual({ error: { code: "VALIDATION_FAILED", en: "Invalid email format" } });
    expect(res.headers.getSetCookie()).toStrictEqual([]);
  });

  it("AC-LOGIN-04: a malformed email is refused", async () => {
    const { app } = setup();
    await register(app);

    const res = await postJson(app, "/login", { email: "not-an-email", password: PASSWORD });

    expect(res.status).toBe(400);
    expect(await res.json()).toStrictEqual({ error: { code: "VALIDATION_FAILED", en: "Invalid email format" } });
    expect(res.headers.getSetCookie()).toStrictEqual([]);
  });

  it("AC-LOGIN-05: a body that is not valid JSON is refused", async () => {
    const { app } = setup();

    const res = await app.request("/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{not json",
    });

    expect(res.status).toBe(400);
    expect(await res.json()).toStrictEqual(MALFORMED_JSON);
    expect(res.headers.getSetCookie()).toStrictEqual([]);
  });

  it("AC-LOGIN-06: a storage failure gives a generic error and leaks no details", async () => {
    const logError = vi.spyOn(console, "error").mockImplementation(() => {});
    const failingRepository = {
      ...createInMemoryAccountRepository(),
      findByEmail: rejectWith(new Error("connection refused")),
    };
    const { app } = setup({ accountRepository: failingRepository });

    const res = await login(app);

    expect(res.status).toBe(500);
    expect(await res.json()).toStrictEqual(GENERIC_ERROR);
    expect(res.headers.getSetCookie()).toStrictEqual([]);
    expect(logError).toHaveBeenCalledOnce();
    logError.mockRestore();
  });

  it("AC-LOGIN-13: logging in again replaces this session and leaves other devices alone", async () => {
    const { app } = setup();
    await register(app);
    const otherDevice = await startSession(app);
    const oldSession = await startSession(app);

    const res = await login(app, EMAIL, PASSWORD, oldSession);

    expect(res.status).toBe(200);
    const newSession = cookieHeader(sessionIdFrom(res));
    expect(newSession).not.toBe(oldSession);
    await expectSignedOut(app, oldSession);
    await expectSignedIn(app, newSession);
    await expectSignedIn(app, otherDevice);
  });

  it("AC-LOGIN-13: a refused login keeps the session that was already there", async () => {
    const { app } = setup();
    await register(app);
    const session = await startSession(app);

    const res = await login(app, EMAIL, "wrong-horse-battery", session);

    expect(res.status).toBe(401);
    expect(res.headers.getSetCookie()).toStrictEqual([]);
    await expectSignedIn(app, session);
  });

  it("AC-LOGIN-24: correct credentials that are not sent as JSON start no session", async () => {
    const { app } = setup();
    await register(app);

    const res = await app.request("/login", {
      method: "POST",
      headers: { "Content-Type": "text/plain" },
      body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
    });

    expect(res.status).toBe(400);
    expect(await res.json()).toStrictEqual(MALFORMED_JSON);
    expect(res.headers.getSetCookie()).toStrictEqual([]);
  });

  it("AC-LOGIN-26: upper and lower case in the email make no difference", async () => {
    const { app } = setup();
    const account = await register(app, "User@Example.com");

    const res = await login(app, "uSER@example.COM");

    expect(res.status).toBe(200);
    expect(await res.json()).toStrictEqual({ id: account.id, username: "User", email: "User@Example.com" });
  });
});

describe("Read the current account", () => {
  it("AC-LOGIN-07: a signed-in user sees their own account", async () => {
    const { app } = setup();
    const account = await register(app);
    const session = await startSession(app);

    const res = await getMe(app, session);

    expect(res.status).toBe(200);
    expect(await res.json()).toStrictEqual({ id: account.id, username: "user", email: EMAIL });
  });

  it("AC-LOGIN-08: a visitor without a session is not signed in", async () => {
    const { app } = setup();
    await register(app);

    await expectSignedOut(app);
  });

  it("AC-LOGIN-08: a made-up session is not accepted", async () => {
    const { app } = setup();
    await register(app);
    await startSession(app);

    await expectSignedOut(app, cookieHeader("A".repeat(43)));
  });

  it("AC-LOGIN-14: a deleted account is signed out", async () => {
    const accounts = createInMemoryAccountRepository();
    let isDeleted = false;
    const { app } = setup({
      accountRepository: {
        ...accounts,
        findByEmail: async (email) => (isDeleted ? undefined : accounts.findByEmail(email)),
        findById: async (id) => (isDeleted ? undefined : accounts.findById(id)),
      },
    });
    await register(app);
    const session = await startSession(app);
    await expectSignedIn(app, session);

    isDeleted = true;

    await expectSignedOut(app, session);
  });
});

describe("Stay logged in", () => {
  it("AC-LOGIN-09: a session ends after 30 days without use, and not a moment earlier", async () => {
    const { app } = setup();
    await register(app);
    const usedInTime = await startSession(app);
    const neverUsed = await startSession(app);

    advanceClockBy(30 * DAY - SECOND);
    await expectSignedIn(app, usedInTime);
    advanceClockBy(2 * SECOND);

    await expectSignedOut(app, neverUsed);
    await expectSignedIn(app, usedInTime);
  });

  it("AC-LOGIN-10: each use starts a new period of 30 days", async () => {
    const { app } = setup();
    await register(app);
    const session = await startSession(app);

    advanceClockBy(29 * DAY);
    await expectSignedIn(app, session);
    advanceClockBy(29 * DAY);
    await expectSignedIn(app, session);
    advanceClockBy(30 * DAY + SECOND);

    await expectSignedOut(app, session);
  });

  it("AC-LOGIN-11: a session ends 90 days after login, however often it is used", async () => {
    const { app } = setup();
    await register(app);
    const session = await startSession(app);

    advanceClockBy(25 * DAY);
    await expectSignedIn(app, session);
    advanceClockBy(25 * DAY);
    await expectSignedIn(app, session);
    advanceClockBy(25 * DAY);
    await expectSignedIn(app, session);
    advanceClockBy(15 * DAY - SECOND);
    await expectSignedIn(app, session);
    advanceClockBy(2 * SECOND);

    await expectSignedOut(app, session);
  });

  it("AC-LOGIN-12: two logins of the same account work side by side", async () => {
    const { app } = setup();
    await register(app);

    const phone = await startSession(app);
    const laptop = await startSession(app);

    expect(phone).not.toBe(laptop);
    await expectSignedIn(app, phone);
    await expectSignedIn(app, laptop);
    await expectSignedIn(app, phone);
  });
});

describe("Log out", () => {
  it("AC-LOGIN-15: logging out clears the cookie and a copy of it no longer works", async () => {
    const { app } = setup();
    await register(app);
    const session = await startSession(app);

    const res = await logout(app, session);

    expect(res.status).toBe(204);
    expect(parseSetCookies(res)).toStrictEqual(CLEARED_SESSION_COOKIE);
    await expectSignedOut(app, session);
  });

  it("AC-LOGIN-15: logging out on one device leaves the other device signed in", async () => {
    const { app } = setup();
    await register(app);
    const phone = await startSession(app);
    const laptop = await startSession(app);

    await logout(app, phone);

    await expectSignedOut(app, phone);
    await expectSignedIn(app, laptop);
  });

  it("AC-LOGIN-16: logging out without a session still clears the cookie", async () => {
    const { app } = setup();

    const res = await logout(app);

    expect(res.status).toBe(204);
    expect(parseSetCookies(res)).toStrictEqual(CLEARED_SESSION_COOKIE);
  });

  it("AC-LOGIN-16: logging out with an unknown session still clears the cookie", async () => {
    const { app } = setup();

    const res = await logout(app, cookieHeader("A".repeat(43)));

    expect(res.status).toBe(204);
    expect(parseSetCookies(res)).toStrictEqual(CLEARED_SESSION_COOKIE);
  });

  it("AC-LOGIN-25: a logout sent by a plain HTML form is refused and the session goes on", async () => {
    const { app } = setup();
    await register(app);
    const session = await startSession(app);

    const res = await app.request("/logout", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", Cookie: session },
      body: "",
    });

    expect(res.status).toBe(400);
    expect(await res.json()).toStrictEqual(MALFORMED_JSON);
    expect(res.headers.getSetCookie()).toStrictEqual([]);
    await expectSignedIn(app, session);
  });

  it("AC-LOGIN-25: a logout that names no content type is refused and the session goes on", async () => {
    const { app } = setup();
    await register(app);
    const session = await startSession(app);

    const res = await app.request("/logout", { method: "POST", headers: { Cookie: session } });

    expect(res.status).toBe(400);
    expect(await res.json()).toStrictEqual(MALFORMED_JSON);
    expect(res.headers.getSetCookie()).toStrictEqual([]);
    await expectSignedIn(app, session);
  });
});

describe("Store sessions", () => {
  const sha256 = (text: string) => createHash("sha256").update(text).digest("hex");

  const createRecordingSessionRepository = () => {
    const inner = createInMemorySessionRepository();
    const savedHashes: string[] = [];
    const received: unknown[] = [];
    const repository: SessionRepository = {
      save: (session) => {
        savedHashes.push(session.idHash);
        received.push(session);
        return inner.save(session);
      },
      findByHash: (idHash) => {
        received.push(idHash);
        return inner.findByHash(idHash);
      },
      recordUse: (idHash, usedAt) => {
        received.push(idHash);
        return inner.recordUse(idHash, usedAt);
      },
      deleteByHash: (idHash) => {
        received.push(idHash);
        return inner.deleteByHash(idHash);
      },
    };
    return { repository, savedHashes, received };
  };

  it("AC-LOGIN-23: storage gets the hash of a session ID and never the ID itself", async () => {
    const { repository, savedHashes, received } = createRecordingSessionRepository();
    const { app } = setup({ sessionRepository: repository });
    await register(app);

    const sessionId = sessionIdFrom(await login(app));
    advanceClockBy(2 * DAY);
    await expectSignedIn(app, cookieHeader(sessionId));
    await logout(app, cookieHeader(sessionId));

    expect(sessionId).not.toBe("");
    expect(savedHashes.at(-1)).toBe(sha256(sessionId));
    expect(JSON.stringify(received)).not.toContain(sessionId);
  });

  it("AC-LOGIN-23: a stored hash copied into the cookie does not sign anyone in", async () => {
    const { repository, savedHashes } = createRecordingSessionRepository();
    const { app } = setup({ sessionRepository: repository });
    await register(app);
    const session = await startSession(app);
    await expectSignedIn(app, session);

    await expectSignedOut(app, cookieHeader(savedHashes.at(-1) ?? ""));
  });
});

describe("Store passwords", () => {
  const PHC_ARGON2ID = /^\$argon2id\$v=19\$m=19456,t=2,p=1\$[A-Za-z0-9+/]{22}\$[A-Za-z0-9+/]{43}$/;

  it("AC-LOGIN-17: each stored password is an Argon2id hash with its own salt", async () => {
    const inner = createInMemoryAccountRepository();
    const storedHashes: string[] = [];
    const recordingRepository: AccountRepository = {
      ...inner,
      save: (account) => {
        storedHashes.push(account.passwordHash);
        return inner.save(account);
      },
    };
    const { app } = setup({ accountRepository: recordingRepository });

    await register(app, "first@example.com", PASSWORD);
    await register(app, "second@example.com", PASSWORD);

    expect(storedHashes).toHaveLength(2);
    expect(storedHashes[0]).toMatch(PHC_ARGON2ID);
    expect(storedHashes[1]).toMatch(PHC_ARGON2ID);
    expect(storedHashes[0]).not.toBe(storedHashes[1]);
  });

  it("AC-LOGIN-18: passwords up to 128 characters work and longer ones are refused at register", async () => {
    const { app } = setup();
    const longest = "p".repeat(128);

    const accepted = await postJson(app, "/register", { username: "user", email: EMAIL, password: longest });
    const rejected = await postJson(app, "/register", {
      username: "other",
      email: "other@example.com",
      password: "p".repeat(129),
    });
    const loggedIn = await login(app, EMAIL, longest);

    expect(accepted.status).toBe(201);
    expect(rejected.status).toBe(400);
    expect(loggedIn.status).toBe(200);
  });
});
