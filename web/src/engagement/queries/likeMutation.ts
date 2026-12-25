import { mutationOptions } from '@tanstack/react-query';
import { like } from '../services/like';

export const likeMutation = (postId: string) =>
  mutationOptions({
    mutationFn: () => like(postId),
  });
