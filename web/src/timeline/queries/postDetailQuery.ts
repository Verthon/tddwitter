import { queryOptions } from '@tanstack/react-query';
import { httpStatus } from 'src/api/apiFetch';
import { throwsToBoundary } from 'src/api/queryClient';
import { fetchPostDetail } from '../services/fetchPostDetail';
import { timelineKeys } from './timelineKeys';

export const postDetailQuery = (id: string) =>
  queryOptions({
    queryKey: [...timelineKeys.all(), 'postDetail', id] as const,
    queryFn: () => fetchPostDetail(id),
    throwOnError: (error, query) =>
      httpStatus(error) !== 404 && throwsToBoundary(error, query),
    meta: { showsNotFound: true },
  });
