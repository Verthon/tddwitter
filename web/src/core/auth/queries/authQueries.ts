import { mutationOptions, queryOptions } from '@tanstack/react-query';
import type { LoginRequest, RegisterRequest } from '@tddwitter/contract/auth';
import { fetchMe, fetchUser, login, register } from '../services/authService';
import type { UserResponse } from '../types';

const toUser = (user: UserResponse) => ({
  userName: user.userName,
  profileDescription: user.profileDescription,
  avatarUrl: user.avatarUrl,
});

export type User = ReturnType<typeof toUser>;

export const authQueries = {
  all: () => ['auth'] as const,
  me: () =>
    queryOptions({
      queryKey: [...authQueries.all(), 'me'] as const,
      queryFn: fetchMe,
      staleTime: 1000 * 60 * 5,
      gcTime: 1000 * 60 * 10,
      retry: false,
    }),
} as const;

export const userQueries = {
  all: () => ['user'] as const,
  current: () =>
    queryOptions({
      queryKey: [...userQueries.all(), 'current'] as const,
      queryFn: fetchUser,
      select: toUser,
      staleTime: 1000 * 60 * 5,
      gcTime: 1000 * 60 * 10,
    }),
} as const;

export const authMutations = {
  login: () =>
    mutationOptions({
      mutationFn: (data: LoginRequest) => login(data),
    }),
  register: () =>
    mutationOptions({
      mutationFn: (data: RegisterRequest) => register(data),
    }),
} as const;
