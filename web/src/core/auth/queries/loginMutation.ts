import { mutationOptions } from '@tanstack/react-query';
import type { LoginRequest } from '@tddwitter/contract/auth';
import { login } from '../services/login';

export const loginMutation = () =>
  mutationOptions({
    mutationFn: (body: LoginRequest) => login(body),
  });
