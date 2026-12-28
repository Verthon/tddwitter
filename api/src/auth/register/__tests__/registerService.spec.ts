import { describe, it, expect } from "vitest";
import { createRegisterService } from "../registerService.js";
import { createInMemoryAccountRepository } from "../../repository/inMemoryAccountRepository.js";
import { expectSuccess, expectFailureOfType } from "@/common/test-utils/result.js";

const fakeHash = async (password: string) => `hashed_${password}`;

const setup = () => {
  const repository = createInMemoryAccountRepository();
  const service = createRegisterService({ repository, hashPassword: fakeHash });
  return { repository, service };
};

describe("registerService", () => {
  it("creates an account with hashed password", async () => {
    const { service } = setup();

    const result = await service.register({
      username: "user",
      email: "user@example.com",
      password: "correct-horse-battery-1",
    });

    const account = expectSuccess(result);
    expect(account.email).toBe("user@example.com");
    expect(account.passwordHash).toBe("hashed_correct-horse-battery-1");
    expect(account.id).toBe(1);
  });

  it("returns DUPLICATE_EMAIL when email is taken", async () => {
    const { service } = setup();

    await service.register({
      username: "user",
      email: "user@example.com",
      password: "correct-horse-battery-1",
    });

    const result = await service.register({
      username: "other",
      email: "user@example.com",
      password: "correct-horse-battery-2",
    });

    expectFailureOfType(result, "DUPLICATE_EMAIL");
  });
});
