import type { ErrorBody, ErrorCode } from "@tddwitter/contract/auth";

import { localizedMessage } from "@/i18n/localizedResponse.js";

export const errorBody = (code: ErrorCode, en: string): ErrorBody => ({
  error: { code, ...localizedMessage({ en }) },
});
