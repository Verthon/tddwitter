import type { Post } from '@tddwitter/contract/timeline';

export const buildPost = (overrides: Partial<Post> = {}): Post => ({
  id: 'id',
  avatar: 'avatar',
  username: 'username',
  content: 'content',
  timestamp: 'timestamp',
  ...overrides,
});
