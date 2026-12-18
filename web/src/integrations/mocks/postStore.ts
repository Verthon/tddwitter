import type { Post } from '@tddwitter/contract/timeline';
import { createMockStore } from 'src/integrations/mockStore';
import { timelineMockItems } from 'src/timeline/mocks/fixtures';

const created = createMockStore<string, Post>();

export const addPost = (post: Post): Post => {
  created.set(post.id, post);
  return post;
};

export const allPosts = (): Post[] =>
  [...created.values(), ...timelineMockItems].sort((a, b) =>
    b.timestamp.localeCompare(a.timestamp),
  );
