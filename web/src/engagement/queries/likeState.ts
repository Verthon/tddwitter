import type { LikeMetadata } from '@tddwitter/contract/engagement';

export const toLikeState = (metadata: LikeMetadata) => ({
  isLiked: metadata.isLiked,
  likeCount: metadata.likeCount,
});
