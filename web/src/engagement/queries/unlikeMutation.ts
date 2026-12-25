import { mutationOptions } from '@tanstack/react-query';
import { unlike } from '../services/unlike';

export const unlikeMutation = (postId: string) =>
  mutationOptions({
    mutationFn: () => unlike(postId),
  });
