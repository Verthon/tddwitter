import { useInfiniteQuery } from '@tanstack/react-query';
import { toTimelinePosts } from '../queries/timelinePosts';
import { timelineQueries } from '../queries/timelineQueries.gen';

export const useTimelinePosts = () =>
  useInfiniteQuery({ ...timelineQueries.timeline(), select: toTimelinePosts });
