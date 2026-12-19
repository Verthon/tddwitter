import type { InfiniteData } from '@tanstack/react-query';
import type { TimelinePage } from '@tddwitter/contract/timeline';

export const toTimelinePosts = (
  data: InfiniteData<TimelinePage, string | null>,
) => data.pages.flatMap((page) => page.items);
