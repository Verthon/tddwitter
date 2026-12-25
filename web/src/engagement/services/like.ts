import { endpoints } from '@tddwitter/contract/endpoints';
import { endpointPath } from '@tddwitter/contract/http';
import { apiFetch } from 'src/api/apiFetch';

export const like = async (postId: string) =>
  endpoints.like.response.parse(
    await apiFetch(endpointPath(endpoints.like.path, { postId }), {
      method: endpoints.like.method,
    }),
  );
