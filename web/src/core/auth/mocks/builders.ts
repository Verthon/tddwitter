import type { Account } from '@tddwitter/contract/auth';

export const buildAccount = (overrides: Partial<Account> = {}): Account => ({
  id: 1,
  username: 'test_user',
  email: 'test-user@example.test',
  ...overrides,
});
