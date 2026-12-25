import { endpoints } from '@tddwitter/contract/endpoints';
import type { CreatePostRequest } from '@tddwitter/contract/timeline';
import { apiFetch } from 'src/api/apiFetch';

export const createPost = async (body: CreatePostRequest) =>
  endpoints.createPost.response.parse(
    await apiFetch(endpoints.createPost.path, {
      method: endpoints.createPost.method,
      body,
    }),
  );
