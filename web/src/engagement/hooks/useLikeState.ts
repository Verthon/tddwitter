import { useQuery } from '@tanstack/react-query';

import { engagementQueries } from '../queries/engagementQueries.gen';
import { toLikeState } from '../queries/likeState';

export const useLikeState = (postId: string) => {
  const { data } = useQuery({
    ...engagementQueries.likeMetadata(postId),
    select: toLikeState,
  });

  return {
    isLiked: data?.isLiked ?? false,
    likeCount: data?.likeCount ?? 0,
  };
};
