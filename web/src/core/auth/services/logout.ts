import { endpoints } from '@tddwitter/contract/endpoints';
import { apiFetch } from 'src/api/apiFetch';

export const logout = async () => {
  await apiFetch(endpoints.logout.path, {
    method: endpoints.logout.method,
    headers: { 'Content-Type': 'application/json' },
  });
};
