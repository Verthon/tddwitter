import type { RegisterRequest } from '@tddwitter/contract/auth';
import { endpoints } from '@tddwitter/contract/endpoints';
import { apiFetch } from 'src/api/apiFetch';

export const register = async (body: RegisterRequest) =>
  endpoints.register.response.parse(
    await apiFetch(endpoints.register.path, {
      method: endpoints.register.method,
      body,
    }),
  );
