import { describe, expect, it, vi } from "vitest";

import { rejectWith } from "@/common/test-utils/http.js";
import { expectFailureOfType, expectSuccess } from "@/common/test-utils/result.js";
import type { Account } from "../../repository/accountRepository.js";
import { createInMemoryAccountRepository } from "../../repository/inMemoryAccountRepository.js";
import { createInMemorySessionRepository } from "../../repository/inMemorySessionRepository.js";
import type { SessionRepository } from "../../repository/sessionRepository.js";
import { DUMMY_PASSWORD_HASH, createSessionService } from "../sessionService.js";

const ACCOUNT: Account = {
  id: 1,
  username: "user",
  email: "user@example.com",
  passwordHash: "stored-hash",
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
};

const DAY_MS = 24 * 60 * 60 * 1000;

const setup = ({
  sessionRepository = createInMemorySessionRepository(),
  verifyPassword = vi.fn(async (password: string) => password === "right"),
}: {
  sessionRepository?: SessionRepository;
  verifyPassword?: (password: string, passwordHash: string) => Promise<boolean>;
} = {}) => ({
  verifyPassword,
  sessionRepository,
  service: createSessionService({
    accountRepository: createInMemoryAccountRepository([ACCOUNT]),
    sessionRepository,
    verifyPassword,
  }),
});

describe("sessionService.login", () => {
  it("verifies against the dummy hash when the email is unknown", async () => {
    const { service, verifyPassword } = setup();

    const result = await service.login({ email: "nobody@example.com", password: "right" }, undefined);

    expectFailureOfType(result, "INVALID_CREDENTIALS");
    expect(verifyPassword).toHaveBeenCalledExactlyOnceWith("right", DUMMY_PASSWORD_HASH);
  });

  it("accepts a one-character password as input and checks it against the stored hash", async () => {
    const { service, verifyPassword } = setup();

    const result = await service.login({ email: ACCOUNT.email, password: "x" }, undefined);

    expectFailureOfType(result, "INVALID_CREDENTIALS");
    expect(verifyPassword).toHaveBeenCalledExactlyOnceWith("x", ACCOUNT.passwordHash);
  });

  it("rejects when the session cannot be stored", async () => {
    const failingRepository = {
      ...createInMemorySessionRepository(),
      save: rejectWith(new Error("connection refused")),
    };
    const { service } = setup({ sessionRepository: failingRepository });

    await expect(service.login({ email: ACCOUNT.email, password: "right" }, undefined)).rejects.toThrow(
      "connection refused",
    );
  });
});

describe("sessionService.authenticate", () => {
  it("records a use only when the last recorded one is at least 24 hours old", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const sessionRepository = createInMemorySessionRepository();
    const recordUse = vi.spyOn(sessionRepository, "recordUse");
    const { service } = setup({ sessionRepository });
    const loggedInAt = Date.now();
    const { sessionId } = expectSuccess(
      await service.login({ email: ACCOUNT.email, password: "right" }, undefined),
    );

    vi.setSystemTime(loggedInAt + DAY_MS - 1);
    expectSuccess(await service.authenticate(sessionId));
    expect(recordUse).not.toHaveBeenCalled();

    vi.setSystemTime(loggedInAt + DAY_MS);
    expectSuccess(await service.authenticate(sessionId));
    expectSuccess(await service.authenticate(sessionId));
    expect(recordUse).toHaveBeenCalledExactlyOnceWith(expect.any(String), new Date(loggedInAt + DAY_MS));
    vi.useRealTimers();
  });

  it("rejects when the session lookup throws", async () => {
    const failingRepository = {
      ...createInMemorySessionRepository(),
      findByHash: rejectWith(new Error("connection refused")),
    };
    const { service } = setup({ sessionRepository: failingRepository });

    await expect(service.authenticate("some-session-id")).rejects.toThrow("connection refused");
  });
});
