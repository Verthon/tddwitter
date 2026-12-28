import { success, failure } from "@/common/result/Result.js";
import type { AccountRepository } from "../repository/accountRepository.js";
import type { RegisterInput } from "./registerValidation.js";

type RegisterDeps = {
  repository: AccountRepository;
  hashPassword: (password: string) => Promise<string>;
};

export const createRegisterService = (deps: RegisterDeps) => ({
  async register({ username, email, password }: RegisterInput) {
    const passwordHash = await deps.hashPassword(password);
    const result = await deps.repository.save({ username, email, passwordHash });

    if (result._tag === "Failure") {
      return failure(result.error);
    }

    return success(result.value);
  },
});
