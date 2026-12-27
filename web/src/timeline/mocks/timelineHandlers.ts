import { endpoints } from '@tddwitter/contract/endpoints';
import { decodeCursor } from 'src/api/utils/cursor';
import { mockEndpoint } from 'src/integrations/mockEndpoint';
import { allPosts } from 'src/integrations/mocks/postStore';

const pageSize = 10;

export const createTimelineHandler = () =>
  mockEndpoint(endpoints.timeline, ({ request, ok }) => {
    const cursor = new URL(request.url).searchParams.get('cursor');
    const posts = allPosts();
    const lastSeenId = cursor && decodeCursor(cursor);
    const lastSeen = posts.findIndex((item) => item.id === lastSeenId);
    if (cursor && lastSeen === -1) {
      return ok({ items: [], nextCursor: null });
    }

    const startIndex = lastSeen + 1;
    const items = posts.slice(startIndex, startIndex + pageSize);
    const hasMore = startIndex + pageSize < posts.length;
    const last = items.at(-1);
    const nextCursor = hasMore && last ? btoa(last.id) : null;
    return ok({ items, nextCursor });
  });

export const createPostDetailHandler = () =>
  mockEndpoint(endpoints.postDetail, ({ params, ok, error }) => {
    const post = allPosts().find((item) => item.id === params.id);
    return post ? ok(post) : error(404, 'NOT_FOUND', 'Post not found');
  });
