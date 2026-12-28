import { failure, success } from "@/common/result/Result.js";

import type { Account, AccountRepository } from "./accountRepository.js";

export const createInMemoryAccountRepository = (seed: readonly Account[] = []) => {
  const accounts: Account[] = [...seed];
  let nextId = accounts.reduce((max, account) => Math.max(max, account.id), 0) + 1;

  const isSame = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

  return {
    async save(account) {
      if (accounts.some((a) => isSame(a.username, account.username))) {
        return failure({ type: "DUPLICATE_USERNAME" as const });
      }
      if (accounts.some((a) => isSame(a.email, account.email))) {
        return failure({ type: "DUPLICATE_EMAIL" as const });
      }

      const saved: Account = {
        id: nextId++,
        username: account.username,
        email: account.email,
        passwordHash: account.passwordHash,
        createdAt: new Date(),
      };
      accounts.push(saved);
      return success(saved);
    },

    async findByEmail(email) {
      return accounts.find((account) => isSame(account.email, email));
    },

    async findById(id) {
      return accounts.find((account) => account.id === id);
    },
  } satisfies AccountRepository;
};
