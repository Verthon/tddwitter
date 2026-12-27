import type { Session, SessionRepository } from "./sessionRepository.js";

export const createInMemorySessionRepository = (seed: readonly Session[] = []) => {
  const sessions = new Map(seed.map((session) => [session.idHash, session]));

  return {
    async save(session) {
      if (sessions.has(session.idHash)) {
        throw new Error("duplicate session id hash");
      }
      sessions.set(session.idHash, session);
    },

    async findByHash(idHash) {
      return sessions.get(idHash);
    },

    async recordUse(idHash, usedAt) {
      const session = sessions.get(idHash);
      if (session && session.lastUsedAt < usedAt) {
        sessions.set(idHash, { ...session, lastUsedAt: usedAt });
      }
    },

    async deleteByHash(idHash) {
      sessions.delete(idHash);
    },
  } satisfies SessionRepository;
};
