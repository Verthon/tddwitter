import { createInMemorySessionRepository } from "../inMemorySessionRepository.js";

const CREATED_AT = new Date("2026-01-01T12:00:00.000Z");
const session = { idHash: "first", accountId: 1, createdAt: CREATED_AT, lastUsedAt: CREATED_AT };

describe("createInMemorySessionRepository", () => {
  it("never moves the last use back when an older use arrives late", async () => {
    const repository = createInMemorySessionRepository([session]);
    const newer = new Date("2026-01-03T12:00:00.001Z");

    await repository.recordUse("first", newer);
    await repository.recordUse("first", new Date("2026-01-03T12:00:00.000Z"));

    await expect(repository.findByHash("first")).resolves.toStrictEqual({ ...session, lastUsedAt: newer });
  });

  it("does not bring a deleted session back when recording a use", async () => {
    const repository = createInMemorySessionRepository([session]);

    await repository.deleteByHash("first");
    await repository.recordUse("first", new Date("2026-01-03T12:00:00.000Z"));

    await expect(repository.findByHash("first")).resolves.toBeUndefined();
  });
});
