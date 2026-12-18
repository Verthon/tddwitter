import { mutationOptions, queryOptions } from '@tanstack/react-query';
import type { LikeMetadata } from '@tddwitter/contract/engagement';

import {
  fetchLikeMetadata,
  likePost,
  unlikePost,
} from '../services/engagementService';

const toLikeState = (metadata: LikeMetadata) => ({
  isLiked: metadata.isLiked,
  likeCount: metadata.likeCount,
});

export const engagementQueries = {
  all: () => ['engagement'] as const,
  likeMetadata: (postId: string) =>
    queryOptions({
      queryKey: [...engagementQueries.all(), 'likeMetadata', postId] as const,
      queryFn: () => fetchLikeMetadata(postId),
      select: toLikeState,
    }),
};

export const engagementMutations = {
  likePost: () =>
    mutationOptions({
      mutationFn: (postId: string) => likePost(postId),
    }),
  unlikePost: () =>
    mutationOptions({
      mutationFn: (postId: string) => unlikePost(postId),
    }),
};
