import { endpoints } from '@tddwitter/contract/endpoints';
import { endpointPath } from '@tddwitter/contract/http';
import { apiFetch } from 'src/api/apiFetch';

export const fetchLikeMetadata = async (postId: string) =>
  endpoints.likeMetadata.response.parse(
    await apiFetch(endpointPath(endpoints.likeMetadata.path, { postId }), {
      method: endpoints.likeMetadata.method,
    }),
  );

export const likePost = async (postId: string) =>
  endpoints.like.response.parse(
    await apiFetch(endpointPath(endpoints.like.path, { postId }), {
      method: endpoints.like.method,
    }),
  );

export const unlikePost = async (postId: string) =>
  endpoints.unlike.response.parse(
    await apiFetch(endpointPath(endpoints.unlike.path, { postId }), {
      method: endpoints.unlike.method,
    }),
  );
