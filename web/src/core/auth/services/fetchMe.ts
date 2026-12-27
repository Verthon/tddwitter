import { endpoints } from '@tddwitter/contract/endpoints';
import { apiFetch } from 'src/api/apiFetch';

export const fetchMe = async () =>
  endpoints.me.response.parse(
    await apiFetch(endpoints.me.path, {
      method: endpoints.me.method,
    }),
  );
