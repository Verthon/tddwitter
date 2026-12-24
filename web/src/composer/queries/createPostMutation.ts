import { mutationOptions } from '@tanstack/react-query';
import type { CreatePostRequest } from '@tddwitter/contract/timeline';
import { createPost } from '../services/createPost';

export const createPostMutation = () =>
  mutationOptions({
    mutationFn: (body: CreatePostRequest) => createPost(body),
  });
