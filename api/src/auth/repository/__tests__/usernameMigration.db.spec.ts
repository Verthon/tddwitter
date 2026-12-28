import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import postgres from "postgres";

import { createTestSql, TEST_DB } from "@/common/test-utils/testDb.js";

const SCHEMA = "username_migration";
const MIGRATION = "1738175300000_add_username_to_accounts";
const EARLIER_MIGRATIONS = "5";
const API_ROOT = fileURLToPath(new URL("../../../../", import.meta.url));

const admin = createTestSql();
const sql = postgres({ ...TEST_DB, max: 1, onnotice: () => {}, connection: { search_path: SCHEMA } });

const migrate = (direction: "up" | "down", name: string) =>
  execFileSync(
    process.execPath,
    ["node_modules/node-pg-migrate/bin/node-pg-migrate.js", direction, name, "--migrations-dir", "db/migrations", "--schema", SCHEMA, "--create-schema"],
    {
      cwd: API_ROOT,
      stdio: "pipe",
      env: {
        DATABASE_URL: `postgres://${TEST_DB.username}:${TEST_DB.password}@${TEST_DB.host}:${TEST_DB.port}/${TEST_DB.database}`,
      },
    },
  );

const dropSchema = () => admin`DROP SCHEMA IF EXISTS ${admin(SCHEMA)} CASCADE`;

const insertOldAccount = (email: string) =>
  sql`INSERT INTO accounts (email, password_hash) VALUES (${email}, 'hash')`;

const usernames = async () => {
  const rows = await sql<{ username: string }[]>`SELECT username FROM accounts ORDER BY id`;
  return rows.map((row) => row.username);
};

const seedAccounts = () =>
  sql.unsafe(readFileSync(`${API_ROOT}db/seeds/001_accounts.sql`, "utf-8"));

beforeEach(async () => {
  await dropSchema();
  migrate("up", EARLIER_MIGRATIONS);
});
afterAll(async () => {
  await dropSchema();
  await Promise.all([sql.end(), admin.end()]);
});

describe("add username to accounts", () => {
  it("gives every old account a username, and goes down again", async () => {
    await insertOldAccount("ada@example.com");
    await insertOldAccount("bob@example.com");

    migrate("up", MIGRATION);

    await expect(usernames()).resolves.toEqual(["user_1", "user_2"]);

    migrate("down", MIGRATION);

    await expect(sql`SELECT * FROM accounts WHERE id = 1`).resolves.not.toHaveProperty("0.username");
    await expect(insertOldAccount("ada@example.com")).rejects.toThrow("accounts_email_key");
  });

  it("changes nothing when two old accounts differ only in the case of the email", async () => {
    await insertOldAccount("ada@example.com");
    await insertOldAccount("Ada@example.com");

    expect(() => migrate("up", MIGRATION)).toThrow();

    const [account] = await sql`SELECT * FROM accounts WHERE id = 1`;
    expect(account).not.toHaveProperty("username");
  });

  it("seeds a database that had the accounts before, twice", async () => {
    await insertOldAccount("user1@example.com");
    migrate("up", MIGRATION);

    await seedAccounts();
    await seedAccounts();

    const seeded = await usernames();
    expect(seeded).toHaveLength(100);
    expect(seeded[0]).toBe("user_1");
  });

  it("seeds around an account that already holds a seed username, and leaves it unchanged", async () => {
    migrate("up", MIGRATION);
    await sql`INSERT INTO accounts (username, email, password_hash) VALUES ('USER5', 'eve@example.com', 'hash')`;
    const [before] = await sql`SELECT * FROM accounts`;

    await seedAccounts();

    await expect(sql`SELECT * FROM accounts WHERE lower(username) = 'user5'`).resolves.toEqual([before]);
    await expect(sql`SELECT * FROM accounts WHERE email = 'user5@example.com'`).resolves.toHaveLength(0);
    await expect(usernames()).resolves.toHaveLength(100);
  });
});
