import { useMutation, useQueryClient } from '@tanstack/react-query';
import { likeMetadataQuery } from '../queries/likeMetadataQuery';
import { likeMutation } from '../queries/likeMutation';

export const useLike = (postId: string) => {
  const queryClient = useQueryClient();

  return useMutation({
    ...likeMutation(postId),
    onSuccess: (data) =>
      queryClient.setQueryData(likeMetadataQuery(postId).queryKey, data),
  });
};
