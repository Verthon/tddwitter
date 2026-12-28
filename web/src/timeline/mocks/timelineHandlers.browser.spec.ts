import { timelinePageSchema } from '@tddwitter/contract/timeline';
import { buildPost } from 'src/integrations/mocks/buildPost';
import { addPost, allPosts } from 'src/integrations/mocks/postStore';
import { describe, expect, it } from 'vitest';

const readAll = async (
  cursor: string | null = null,
  pagesLeft = 5,
): Promise<string[]> => {
  const query = cursor ? `?cursor=${encodeURIComponent(cursor)}` : '';
  const response = await fetch(`/api/timeline${query}`);
  const { items, nextCursor } = timelinePageSchema.parse(await response.json());
  const ids = items.map(({ id }) => id);
  return nextCursor && pagesLeft > 1
    ? [...ids, ...(await readAll(nextCursor, pagesLeft - 1))]
    : ids;
};

describe('createTimelineHandler', () => {
  it('pages through posts with equal timestamps without losing or repeating any', async () => {
    for (let index = 0; index < 12; index += 1) {
      addPost(
        buildPost({
          id: `same-${index}`,
          timestamp: '2030-01-01T00:00:00.000Z',
        }),
      );
    }

    expect(await readAll()).toEqual(allPosts().map(({ id }) => id));
  });
});
