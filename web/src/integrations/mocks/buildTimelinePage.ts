import type { TimelinePage } from '@tddwitter/contract/timeline';

export const buildTimelinePage = (
  overrides: Partial<TimelinePage> = {},
): TimelinePage => ({
  items: [],
  nextCursor: null,
  ...overrides,
});
