import type { Sql } from "postgres";

import { failure, success, type Result } from "@/common/result/Result.js";
import { violatedUniqueConstraint } from "@/infra/errors.js";

export type Account = {
  readonly id: number;
  readonly username: string;
  readonly email: string;
  readonly passwordHash: string;
  readonly createdAt: Date;
};

export type NewAccount = {
  readonly username: string;
  readonly email: string;
  readonly passwordHash: string;
};

export type DuplicateEmail = { type: "DUPLICATE_EMAIL" };
export type DuplicateUsername = { type: "DUPLICATE_USERNAME" };

export type AccountRepository = {
  save(account: NewAccount): Promise<Result<Account, DuplicateEmail | DuplicateUsername>>;
  findByEmail(email: string): Promise<Account | undefined>;
  findById(id: number): Promise<Account | undefined>;
};

type AccountRow = {
  id: number;
  username: string;
  email: string;
  password_hash: string;
  created_at: Date;
};

const toAccount = (row: AccountRow): Account => ({
  id: row.id,
  username: row.username,
  email: row.email,
  passwordHash: row.password_hash,
  createdAt: row.created_at,
});

export const createSQLAccountRepository = (sql: Sql): AccountRepository => ({
  async save(account) {
    try {
      const [row] = await sql<AccountRow[]>`
        INSERT INTO accounts (username, email, password_hash)
        VALUES (${account.username}, ${account.email}, ${account.passwordHash})
        RETURNING id, username, email, password_hash, created_at
      `;
      if (!row) {
        throw new Error("INSERT INTO accounts returned no row");
      }
      return success(toAccount(row));
    } catch (error) {
      const constraint = violatedUniqueConstraint(error);
      if (constraint === "accounts_username_lower_key") {
        return failure({ type: "DUPLICATE_USERNAME" as const });
      }
      if (constraint === "accounts_email_lower_key") {
        return failure({ type: "DUPLICATE_EMAIL" as const });
      }
      throw error;
    }
  },

  async findByEmail(email) {
    const [row] = await sql<AccountRow[]>`
      SELECT id, username, email, password_hash, created_at
      FROM accounts
      WHERE lower(email) = lower(${email})
    `;
    return row ? toAccount(row) : undefined;
  },

  async findById(id) {
    const [row] = await sql<AccountRow[]>`
      SELECT id, username, email, password_hash, created_at
      FROM accounts
      WHERE id = ${id}
    `;
    return row ? toAccount(row) : undefined;
  },
});
