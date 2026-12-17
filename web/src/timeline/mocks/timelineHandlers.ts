import { endpoints } from '@tddwitter/contract/endpoints';
import { decodeCursor } from 'src/api/utils/cursor';
import { mockEndpoint } from 'src/integrations/mockEndpoint';
import type { PostDetailResponse, TimelineResponse } from '../types';
import { timelineMockItems } from './fixtures';

export const createTimelineHandler = () =>
  mockEndpoint(endpoints.timeline, ({ request, ok }) => {
    const url = new URL(request.url);
    const cursor = url.searchParams.get('cursor');
    const limit = Number(url.searchParams.get('limit')) || 10;

    let startIndex = 0;
    if (cursor) {
      const cursorTimestamp = decodeCursor(cursor);
      startIndex = timelineMockItems.findIndex(
        (item) => item.timestamp < cursorTimestamp,
      );
      if (startIndex === -1) {
        const empty: TimelineResponse = {
          items: [],
          nextCursor: null,
          hasMore: false,
        };
        return ok(empty);
      }
    }

    const items = timelineMockItems.slice(startIndex, startIndex + limit);
    const hasMore = startIndex + limit < timelineMockItems.length;
    const nextCursor =
      hasMore && items.length > 0 ? btoa(items.at(-1)!.timestamp) : null;

    const page: TimelineResponse = { items, nextCursor, hasMore };
    return ok(page);
  });

export const createPostDetailHandler = () =>
  mockEndpoint(endpoints.postDetail, ({ params, ok, error }) => {
    const post = timelineMockItems.find((item) => item.id === params.id);

    if (!post) {
      return error(404, 'Post not found');
    }

    const detail: PostDetailResponse = {
      id: post.id,
      avatar: post.avatar,
      username: post.username,
      content: post.content,
      timestamp: post.timestamp,
    };
    return ok(detail);
  });
