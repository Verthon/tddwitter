import { endpoints } from '@tddwitter/contract/endpoints';
import { decodeCursor } from 'src/api/utils/cursor';
import { mockEndpoint } from 'src/integrations/mockEndpoint';
import { allPosts } from 'src/integrations/mocks/postStore';

const pageSize = 10;

export const createTimelineHandler = () =>
  mockEndpoint(endpoints.timeline, ({ request, ok }) => {
    const cursor = new URL(request.url).searchParams.get('cursor');
    const posts = allPosts();
    const startIndex = cursor
      ? posts.findIndex((item) => item.timestamp < decodeCursor(cursor))
      : 0;
    if (startIndex === -1) {
      return ok({ items: [], nextCursor: null });
    }

    const items = posts.slice(startIndex, startIndex + pageSize);
    const hasMore = startIndex + pageSize < posts.length;
    const last = items.at(-1);
    const nextCursor = hasMore && last ? btoa(last.timestamp) : null;
    return ok({ items, nextCursor });
  });

export const createPostDetailHandler = () =>
  mockEndpoint(endpoints.postDetail, ({ params, ok, error }) => {
    const post = allPosts().find((item) => item.id === params.id);
    return post ? ok(post) : error(404, 'Post not found');
  });
