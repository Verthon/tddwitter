import { useMutation, useQueryClient } from '@tanstack/react-query';

import {
  engagementMutations,
  engagementQueries,
} from '../queries/engagementQueries';

export const useLikePost = (postId: string) => {
  const queryClient = useQueryClient();
  const { queryKey } = engagementQueries.likeMetadata(postId);

  const likeMutation = useMutation({
    ...engagementMutations.likePost(),
    onSuccess: (metadata) => queryClient.setQueryData(queryKey, metadata),
  });

  const unlikeMutation = useMutation({
    ...engagementMutations.unlikePost(),
    onSuccess: (metadata) => queryClient.setQueryData(queryKey, metadata),
  });

  return {
    like: () => likeMutation.mutate(postId),
    unlike: () => unlikeMutation.mutate(postId),
  };
};
