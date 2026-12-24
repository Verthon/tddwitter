import { useMutation, useQueryClient } from '@tanstack/react-query';
import { likeMetadataQuery } from '../queries/likeMetadataQuery';
import { unlikeMutation } from '../queries/unlikeMutation';

export const useUnlike = (postId: string) => {
  const queryClient = useQueryClient();

  return useMutation({
    ...unlikeMutation(postId),
    onSuccess: (data) =>
      queryClient.setQueryData(likeMetadataQuery(postId).queryKey, data),
  });
};
