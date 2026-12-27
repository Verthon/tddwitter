import type { Sql } from "postgres";

export type Session = {
  readonly idHash: string;
  readonly accountId: number;
  readonly createdAt: Date;
  readonly lastUsedAt: Date;
};

export type SessionRepository = {
  save(session: Session): Promise<void>;
  findByHash(idHash: string): Promise<Session | undefined>;
  recordUse(idHash: string, usedAt: Date): Promise<void>;
  deleteByHash(idHash: string): Promise<void>;
};

type SessionRow = {
  id_hash: string;
  account_id: number;
  created_at: Date;
  last_used_at: Date;
};

const toSession = (row: SessionRow): Session => ({
  idHash: row.id_hash,
  accountId: row.account_id,
  createdAt: row.created_at,
  lastUsedAt: row.last_used_at,
});

export const createSQLSessionRepository = (sql: Sql): SessionRepository => ({
  async save(session) {
    await sql`
      INSERT INTO sessions (id_hash, account_id, created_at, last_used_at)
      VALUES (${session.idHash}, ${session.accountId}, ${session.createdAt}, ${session.lastUsedAt})
    `;
  },

  async findByHash(idHash) {
    const [row] = await sql<SessionRow[]>`
      SELECT id_hash, account_id, created_at, last_used_at
      FROM sessions
      WHERE id_hash = ${idHash}
    `;
    return row ? toSession(row) : undefined;
  },

  async recordUse(idHash, usedAt) {
    await sql`
      UPDATE sessions
      SET last_used_at = ${usedAt}
      WHERE id_hash = ${idHash} AND last_used_at < ${usedAt}
    `;
  },

  async deleteByHash(idHash) {
    await sql`
      DELETE FROM sessions
      WHERE id_hash = ${idHash}
    `;
  },
});
