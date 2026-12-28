import { createTestSql, truncateAllTables } from "@/common/test-utils/testDb.js";
import { createSQLAccountRepository } from "../accountRepository.js";

const sql = createTestSql();
const repository = createSQLAccountRepository(sql);
const newAccount = { username: "Ada_1", email: "ada@example.com", passwordHash: "hash" };

beforeEach(() => truncateAllTables(sql));
afterAll(() => sql.end());

describe("createSQLAccountRepository", () => {
  it("saves an account and finds it by email and by id", async () => {
    const saved = await repository.save(newAccount);

    if (saved._tag !== "Success") throw new Error("expected save to succeed");
    expect(saved.value).toMatchObject(newAccount);
    expect(saved.value.createdAt).toBeInstanceOf(Date);
    await expect(repository.findByEmail(newAccount.email)).resolves.toEqual(saved.value);
    await expect(repository.findById(saved.value.id)).resolves.toEqual(saved.value);
  });

  it.each([
    ["DUPLICATE_USERNAME", { username: "aDA_1", email: "other@example.com" }],
    ["DUPLICATE_EMAIL", { username: "other", email: "ADA@Example.com" }],
  ])("returns %s for another case of the value", async (type, taken) => {
    await repository.save(newAccount);

    const second = await repository.save({ ...taken, passwordHash: "other" });

    expect(second).toEqual({ _tag: "Failure", error: { type } });
  });

  it("lets only one of two saves of a username at the same moment win", async () => {
    const results = await Promise.all([
      repository.save(newAccount),
      repository.save({ ...newAccount, email: "other@example.com" }),
    ]);

    expect(results.map((result) => result._tag).toSorted()).toEqual(["Failure", "Success"]);
    expect(results.find((result) => result._tag === "Failure")).toEqual({
      _tag: "Failure",
      error: { type: "DUPLICATE_USERNAME" },
    });
  });

  it("finds an account by email in another case and keeps the case as typed", async () => {
    await repository.save({ ...newAccount, email: "Ada@Example.com" });

    await expect(repository.findByEmail("ada@example.COM")).resolves.toMatchObject({
      username: "Ada_1",
      email: "Ada@Example.com",
    });
  });

  it("refuses a username that breaks the rule", async () => {
    await expect(repository.save({ ...newAccount, username: "ada-1" })).rejects.toThrow(
      "accounts_username_check",
    );
  });

  it("returns DUPLICATE_EMAIL when the email is taken", async () => {
    await repository.save(newAccount);

    const second = await repository.save({ ...newAccount, username: "other", passwordHash: "other" });

    expect(second).toEqual({
      _tag: "Failure",
      error: { type: "DUPLICATE_EMAIL" },
    });
  });

  it("rethrows database errors that are not a unique violation", async () => {
    const invalid = { username: "ada", email: "a\u0000b@example.com", passwordHash: "hash" };

    await expect(repository.save(invalid)).rejects.toThrow();
  });

  it("returns undefined for an unknown email or id", async () => {
    await expect(repository.findByEmail("nobody@example.com")).resolves.toBeUndefined();
    await expect(repository.findById(999)).resolves.toBeUndefined();
  });
});
