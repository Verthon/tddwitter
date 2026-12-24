import { useQuery } from '@tanstack/react-query';
import { likeMetadataQuery } from '../queries/likeMetadataQuery';

export const useLikeMetadata = (postId: string) =>
  useQuery(likeMetadataQuery(postId));
