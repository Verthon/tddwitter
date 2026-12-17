import type { Account } from '@tddwitter/contract/auth';
import type { UserResponse } from '../types';

export const buildAccount = (overrides: Partial<Account> = {}): Account => ({
  id: 1,
  email: 'test-user@example.test',
  ...overrides,
});

export const buildUser = (
  overrides: Partial<UserResponse> = {},
): UserResponse => ({
  id: 'test-user-id',
  userName: 'test-user',
  profileDescription: 'Profile of a fake test user.',
  avatarUrl: 'https://api.dicebear.com/7.x/avataaars/svg?seed=test-user',
  ...overrides,
});
