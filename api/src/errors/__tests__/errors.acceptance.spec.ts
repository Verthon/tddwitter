import { errorBodySchema } from "@tddwitter/contract/auth";
import { contractIssues } from "@tddwitter/contract/exact";
import { describe, expect, it, vi } from "vitest";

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

const setup = (timelineRepository = createInMemoryTimelineRepository([])) => {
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
    timelineService: createTimelineService({ repository: timelineRepository }),
  });
};

const postRaw = (app: ReturnType<typeof setup>, path: string, body: string) =>
  app.request(path, { method: "POST", headers: { "Content-Type": "application/json" }, body });

const post = (app: ReturnType<typeof setup>, path: string, body: unknown) =>
  postRaw(app, path, JSON.stringify(body));

const expectError = async (res: Response, status: number, code: string) => {
  expect(res.status).toBe(status);
  expect(res.headers.get("Content-Type")).toContain("application/json");
  const body: unknown = await res.json();
  expect(body).toStrictEqual({ error: { code, en: expect.stringMatching(/\S/) } });
  expect(contractIssues(errorBodySchema, body)).toEqual([]);
};

describe("Name every error", () => {
  it("AC-ERRORS-01: registering an email twice says the email is taken", async () => {
    const app = setup();
    await post(app, "/api/auth/register", NEW_ACCOUNT);

    const res = await post(app, "/api/auth/register", { ...NEW_ACCOUNT, username: "other" });

    await expectError(res, 409, "EMAIL_TAKEN");
  });

  it("AC-ERRORS-02: a wrong password says the credentials are invalid", async () => {
    const app = setup();
    await post(app, "/api/auth/register", NEW_ACCOUNT);

    const res = await post(app, "/api/auth/login", { ...CREDENTIALS, password: "wrong-password-123" });

    await expectError(res, 401, "INVALID_CREDENTIALS");
  });

  it("AC-ERRORS-03: asking for the current account without a login says nobody is logged in", async () => {
    const res = await setup().request("/api/auth/me");

    await expectError(res, 401, "UNAUTHENTICATED");
  });

  it("AC-ERRORS-04: registering without a password says the input is not valid", async () => {
    const res = await post(setup(), "/api/auth/register", { username: "user", email: CREDENTIALS.email });

    await expectError(res, 400, "VALIDATION_FAILED");
  });

  it("AC-ERRORS-04: logging in without a password says the input is not valid", async () => {
    const res = await post(setup(), "/api/auth/login", { email: CREDENTIALS.email });

    await expectError(res, 400, "VALIDATION_FAILED");
  });

  it("AC-ERRORS-04: a timeline with a bad limit says the input is not valid", async () => {
    const res = await setup().request("/api/timeline?limit=abc");

    await expectError(res, 400, "VALIDATION_FAILED");
  });

  it("AC-ERRORS-05: logging in with broken JSON says the JSON is malformed", async () => {
    const res = await postRaw(setup(), "/api/auth/login", "{");

    await expectError(res, 400, "MALFORMED_JSON");
  });

  it("AC-ERRORS-05: registering with broken JSON says the JSON is malformed", async () => {
    const res = await postRaw(setup(), "/api/auth/register", "{");

    await expectError(res, 400, "MALFORMED_JSON");
  });

  it("AC-ERRORS-06: an unknown address says it was not found", async () => {
    const res = await setup().request("/api/does-not-exist");

    await expectError(res, 404, "NOT_FOUND");
  });

  it("AC-ERRORS-07: a storage failure says something went wrong and hides the cause", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const app = setup({
      findAllCursorBased: () => Promise.reject(new Error("connection to db-internal refused")),
    });

    const res = await app.request("/api/timeline");
    const text = await res.clone().text();

    await expectError(res, 500, "INTERNAL_ERROR");
    expect(text).not.toContain("db-internal");
  });

  it("AC-ERRORS-08: the contract refuses a code that is not on the list", () => {
    const body = { error: { code: "NOT_ON_THE_LIST", en: "Some text" } };

    expect(errorBodySchema.safeParse(body).success).toBe(false);
  });
});
