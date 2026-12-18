import { createMockStore } from 'src/integrations/mockStore';

import type { LikeMetadata } from '@tddwitter/contract/engagement';
import { buildLikeMetadata } from 'src/integrations/mocks/engagementBuilders.gen';

const likes = createMockStore<string, LikeMetadata>();

export const getLikeMetadata = (postId: string): LikeMetadata => {
  const stored = likes.get(postId);
  if (stored) {
    return stored;
  }
  const created = buildLikeMetadata();
  likes.set(postId, created);
  return created;
};

export const toggleLike = (postId: string): LikeMetadata => {
  const current = getLikeMetadata(postId);
  const updated = buildLikeMetadata({
    isLiked: !current.isLiked,
    likeCount: current.isLiked ? current.likeCount - 1 : current.likeCount + 1,
  });
  likes.set(postId, updated);
  return updated;
};
