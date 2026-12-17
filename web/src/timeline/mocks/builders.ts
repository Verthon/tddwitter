import type { TimelineItem } from '../types';

export const buildTimelineItem = (
  overrides: Partial<TimelineItem> = {},
): TimelineItem => ({
  id: 'test-post-id',
  avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=test-user',
  username: 'test-user',
  content: 'Fake post written by a test user.',
  timestamp: '2024-01-20T10:30:00.000Z',
  ...overrides,
});
