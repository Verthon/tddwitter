import { mutationOptions } from '@tanstack/react-query';
import type { RegisterRequest } from '@tddwitter/contract/auth';
import { register } from '../services/register';

export const registerMutation = () =>
  mutationOptions({
    mutationFn: (body: RegisterRequest) => register(body),
  });
