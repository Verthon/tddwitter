import type { TimelineItem } from '../types';
import { buildTimelineItem } from './builders';

const newestPostAt = Date.UTC(2024, 0, 20, 10, 30);
const hour = 60 * 60 * 1000;

export const timelineMockItems: TimelineItem[] = Array.from(
  { length: 15 },
  (_, index) => {
    const number = index + 1;
    return buildTimelineItem({
      id: String(number),
      avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=test-user-${number}`,
      username: `test-user-${number}`,
      content: `Fake post #${number} written by a test user.`,
      timestamp: new Date(newestPostAt - index * hour).toISOString(),
    });
  },
);
