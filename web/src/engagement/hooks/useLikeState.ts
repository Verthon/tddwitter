import { useQuery } from '@tanstack/react-query';

import { likeMetadataQuery } from '../queries/likeMetadataQuery';
import { toLikeState } from '../queries/likeState';

export const useLikeState = (postId: string) => {
  const { data } = useQuery({
    ...likeMetadataQuery(postId),
    select: toLikeState,
  });

  return {
    isLiked: data?.isLiked ?? false,
    likeCount: data?.likeCount ?? 0,
  };
};
