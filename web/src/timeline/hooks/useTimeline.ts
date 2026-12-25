import { useInfiniteQuery } from '@tanstack/react-query';
import { timelineQuery } from '../queries/timelineQuery';

export const useTimeline = () => useInfiniteQuery(timelineQuery());
