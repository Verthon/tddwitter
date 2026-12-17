import { endpoints } from '@tddwitter/contract/endpoints';
import type { CreatePostRequest, CreatePostResponse } from '../types';

export const createPost = async (
  data: CreatePostRequest,
): Promise<CreatePostResponse> => {
  const url = new URL(endpoints.createPost.path, window.location.origin);

  const response = await fetch(url.toString(), {
    method: endpoints.createPost.method,
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    throw new Error(`Failed to create post: ${response.statusText}`);
  }

  return response.json();
};
