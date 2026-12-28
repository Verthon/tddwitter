import { createTestSql, truncateAllTables } from "@/common/test-utils/testDb.js";
import { createSQLAccountRepository } from "../accountRepository.js";
import { createSQLSessionRepository } from "../sessionRepository.js";

const sql = createTestSql();
const accountRepository = createSQLAccountRepository(sql);
const repository = createSQLSessionRepository(sql);
const CREATED_AT = new Date("2026-01-01T12:00:00.000Z");

const saveAccount = async () => {
  const result = await accountRepository.save({ username: "ada", email: "ada@example.com", passwordHash: "hash" });
  if (result._tag !== "Success") throw new Error("expected save to succeed");
  return result.value.id;
};

const sessionOf = (accountId: number, idHash: string) => ({
  idHash,
  accountId,
  createdAt: CREATED_AT,
  lastUsedAt: CREATED_AT,
});

beforeEach(() => truncateAllTables(sql));
afterAll(() => sql.end());

describe("createSQLSessionRepository", () => {
  it("saves a session and finds it by hash", async () => {
    const session = sessionOf(await saveAccount(), "first");

    await repository.save(session);

    await expect(repository.findByHash("first")).resolves.toStrictEqual(session);
  });

  it("finds nothing for an unknown hash", async () => {
    await expect(repository.findByHash("unknown")).resolves.toBeUndefined();
  });

  it("changes only the last use when recording a use", async () => {
    const session = sessionOf(await saveAccount(), "first");
    await repository.save(session);
    const usedAt = new Date("2026-01-03T12:00:00.000Z");

    await repository.recordUse("first", usedAt);

    await expect(repository.findByHash("first")).resolves.toStrictEqual({ ...session, lastUsedAt: usedAt });
  });

  it("never moves the last use back when an older use arrives late", async () => {
    await repository.save(sessionOf(await saveAccount(), "first"));
    const newer = new Date("2026-01-03T12:00:00.001Z");
    const older = new Date("2026-01-03T12:00:00.000Z");

    await repository.recordUse("first", newer);
    await repository.recordUse("first", older);

    await expect(repository.findByHash("first")).resolves.toMatchObject({ lastUsedAt: newer });
  });

  it("keeps the other sessions of the account when deleting one", async () => {
    const accountId = await saveAccount();
    await repository.save(sessionOf(accountId, "first"));
    await repository.save(sessionOf(accountId, "second"));

    await repository.deleteByHash("first");

    await expect(repository.findByHash("first")).resolves.toBeUndefined();
    await expect(repository.findByHash("second")).resolves.toStrictEqual(sessionOf(accountId, "second"));
  });

  it("refuses a session for an unknown account", async () => {
    await expect(repository.save(sessionOf(999, "first"))).rejects.toThrow();
  });

  it("deletes the sessions of a deleted account", async () => {
    const accountId = await saveAccount();
    await repository.save(sessionOf(accountId, "first"));

    await sql`DELETE FROM accounts WHERE id = ${accountId}`;

    await expect(repository.findByHash("first")).resolves.toBeUndefined();
  });
});
