import type { LikeMetadata } from '@tddwitter/contract/engagement';

export const buildLikeMetadata = (
  overrides: Partial<LikeMetadata> = {},
): LikeMetadata => ({
  isLiked: false,
  likeCount: 3,
  ...overrides,
});
