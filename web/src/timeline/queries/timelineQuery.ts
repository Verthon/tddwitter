import { infiniteQueryOptions } from '@tanstack/react-query';
import { fetchTimeline } from '../services/fetchTimeline';
import { timelineKeys } from './timelineKeys';

export const timelineQuery = () =>
  infiniteQueryOptions({
    queryKey: [...timelineKeys.all(), 'timeline', 'infinite'] as const,
    queryFn: ({ pageParam }) => fetchTimeline(pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
    select: (data) => data.pages.flatMap((page) => page.items),
  });
