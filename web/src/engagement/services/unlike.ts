import { endpoints } from '@tddwitter/contract/endpoints';
import { endpointPath } from '@tddwitter/contract/http';
import { apiFetch } from 'src/api/apiFetch';

export const unlike = async (postId: string) =>
  endpoints.unlike.response.parse(
    await apiFetch(endpointPath(endpoints.unlike.path, { postId }), {
      method: endpoints.unlike.method,
    }),
  );
