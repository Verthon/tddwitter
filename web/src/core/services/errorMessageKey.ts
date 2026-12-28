import type { ErrorCode } from '@tddwitter/contract/auth';
import { errorCode } from 'src/api/apiFetch';
import type { MessageKey } from 'src/i18n/useTranslation';

const errorMessageKeys = {
  EMAIL_TAKEN: 'core.error.emailTaken',
  USERNAME_TAKEN: 'core.error.usernameTaken',
  INVALID_CREDENTIALS: 'core.auth.login.error.invalidCredentials',
} as const satisfies Partial<Record<ErrorCode, MessageKey>>;

const hasOwnMessage = (code: string): code is keyof typeof errorMessageKeys =>
  Object.hasOwn(errorMessageKeys, code);

export const errorMessageKey = (error: unknown) => {
  const code = errorCode(error);
  return code !== undefined && hasOwnMessage(code)
    ? errorMessageKeys[code]
    : 'core.error.generic';
};
