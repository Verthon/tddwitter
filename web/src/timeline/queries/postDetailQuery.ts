import { queryOptions } from '@tanstack/react-query';
import { fetchPostDetail } from '../services/fetchPostDetail';
import { timelineKeys } from './timelineKeys';

export const postDetailQuery = (id: string) =>
  queryOptions({
    queryKey: [...timelineKeys.all(), 'postDetail', id] as const,
    queryFn: () => fetchPostDetail(id),
  });
