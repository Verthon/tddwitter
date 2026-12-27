import { queryOptions } from '@tanstack/react-query';
import { detailQuery } from 'src/api/queryClient';
import { fetchMe } from '../services/fetchMe';
import { authKeys } from './authKeys';

export const meQuery = () =>
  queryOptions({
    queryKey: [...authKeys.all(), 'me'] as const,
    queryFn: fetchMe,
    staleTime: 1000 * 60 * 5,
    gcTime: 1000 * 60 * 10,
    ...detailQuery,
  });
