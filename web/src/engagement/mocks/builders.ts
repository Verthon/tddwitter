import type { LikeMetadata } from '../types';

export const buildLikeMetadata = (
  overrides: Partial<LikeMetadata> = {},
): LikeMetadata => ({
  isLiked: false,
  likeCount: 3,
  ...overrides,
});
