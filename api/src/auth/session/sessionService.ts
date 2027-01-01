import { failure, success, type Result } from "@/common/result/Result.js";
import type { LoginInput } from "../login/loginSchema.js";
import { createSessionId, hashSessionId } from "../model/sessionId.js";
import { isSessionLive, isUseDueForRecording } from "../model/sessionLimits.js";
import type { AccountRepository } from "../repository/accountRepository.js";
import type { SessionRepository } from "../repository/sessionRepository.js";

type SessionDeps = {
  accountRepository: AccountRepository;
  sessionRepository: SessionRepository;
  verifyPassword: (password: string, passwordHash: string) => Promise<boolean>;
};

export type SignedInAccount = { readonly id: number; readonly username: string; readonly email: string };

export const DUMMY_PASSWORD_HASH =
  "$argon2id$v=19$m=19456,t=2,p=1$+C8+z0BEQRyr6WEmfBbwug$omn3KovoysOMEVwl10sTfqqkws4AtAsgs8drqHxjX/0";

const invalidCredentials = () => failure({ type: "INVALID_CREDENTIALS" as const });
const invalidSession = () => failure({ type: "INVALID_SESSION" as const });

export const createSessionService = ({ accountRepository, sessionRepository, verifyPassword }: SessionDeps) => {
  const endSession = (sessionId: string) => sessionRepository.deleteByHash(hashSessionId(sessionId));

  const startSession = async (accountId: number, presentedSessionId: string | undefined) => {
    const sessionId = createSessionId();
    const now = new Date(Date.now());
    await sessionRepository.save({ idHash: hashSessionId(sessionId), accountId, createdAt: now, lastUsedAt: now });
    if (presentedSessionId) {
      await endSession(presentedSessionId);
    }
    return sessionId;
  };

  return {
    startSession,

    async login({ email, password }: LoginInput, presentedSessionId: string | undefined) {
      const account = await accountRepository.findByEmail(email);
      if (!account) {
        await verifyPassword(password, DUMMY_PASSWORD_HASH);
        return invalidCredentials();
      }
      if (!(await verifyPassword(password, account.passwordHash))) {
        return invalidCredentials();
      }

      const sessionId = await startSession(account.id, presentedSessionId);
      return success({ account: { id: account.id, username: account.username, email: account.email }, sessionId });
    },

    async authenticate(
      sessionId: string | undefined,
    ): Promise<Result<SignedInAccount, { type: "INVALID_SESSION" }>> {
      if (!sessionId) {
        return invalidSession();
      }
      const session = await sessionRepository.findByHash(hashSessionId(sessionId));
      const now = Date.now();
      if (!session || !isSessionLive(session, now)) {
        return invalidSession();
      }
      const account = await accountRepository.findById(session.accountId);
      if (!account) {
        return invalidSession();
      }
      if (isUseDueForRecording(session, now)) {
        await sessionRepository.recordUse(session.idHash, new Date(now));
      }
      return success({ id: account.id, username: account.username, email: account.email });
    },

    async logout(sessionId: string | undefined): Promise<void> {
      if (sessionId) {
        await endSession(sessionId);
      }
    },
  };
};

export type SessionService = ReturnType<typeof createSessionService>;
