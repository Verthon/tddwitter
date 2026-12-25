import { queryOptions } from '@tanstack/react-query';
import { fetchLikeMetadata } from '../services/fetchLikeMetadata';
import { engagementKeys } from './engagementKeys';

export const likeMetadataQuery = (postId: string) =>
  queryOptions({
    queryKey: [...engagementKeys.all(), 'likeMetadata', postId] as const,
    queryFn: () => fetchLikeMetadata(postId),
  });
