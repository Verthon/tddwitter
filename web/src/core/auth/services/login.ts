import type { LoginRequest } from '@tddwitter/contract/auth';
import { endpoints } from '@tddwitter/contract/endpoints';
import { apiFetch } from 'src/api/apiFetch';

export const login = async (body: LoginRequest) =>
  endpoints.login.response.parse(
    await apiFetch(endpoints.login.path, {
      method: endpoints.login.method,
      body,
    }),
  );
