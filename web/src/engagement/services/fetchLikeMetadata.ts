import { endpoints } from '@tddwitter/contract/endpoints';
import { endpointPath } from '@tddwitter/contract/http';
import { apiFetch } from 'src/api/apiFetch';

export const fetchLikeMetadata = async (postId: string) =>
  endpoints.likeMetadata.response.parse(
    await apiFetch(endpointPath(endpoints.likeMetadata.path, { postId }), {
      method: endpoints.likeMetadata.method,
    }),
  );
