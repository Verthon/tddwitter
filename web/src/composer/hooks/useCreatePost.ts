import { useMutation, useQueryClient } from '@tanstack/react-query';
import { timelineKeys } from 'src/timeline/public/timelineKeys';
import { createPostMutation } from '../queries/createPostMutation';

export const useCreatePost = () => {
  const queryClient = useQueryClient();

  return useMutation({
    ...createPostMutation(),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: timelineKeys.all() }),
  });
};
