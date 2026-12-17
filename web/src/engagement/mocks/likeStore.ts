import type { LikeMetadata } from '../types';
import { buildLikeMetadata } from './builders';

const likes = new Map<string, LikeMetadata>();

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
