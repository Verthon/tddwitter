import type { CreatePostResponse } from '../types';

export const buildCreatedPost = (
  overrides: Partial<CreatePostResponse> = {},
): CreatePostResponse => ({
  id: 'test-post-id',
  content: 'Fake post written by a test user.',
  timestamp: '2024-01-20T10:30:00.000Z',
  username: 'test-user',
  avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=test-user',
  ...overrides,
});
