import { endpoints } from '@tddwitter/contract/endpoints';
import { endpointPath } from '@tddwitter/contract/http';
import type {
  PostDetailResponse,
  TimelineParams,
  TimelineResponse,
} from '../types';

export const fetchTimeline = async (
  params: TimelineParams = {},
): Promise<TimelineResponse> => {
  const url = new URL(endpoints.timeline.path, window.location.origin);

  if (params.cursor) {
    url.searchParams.append('cursor', params.cursor);
  }

  if (params.limit) {
    url.searchParams.append('limit', params.limit.toString());
  }

  const response = await fetch(url.toString(), {
    method: endpoints.timeline.method,
    headers: {
      'Content-Type': 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch timeline: ${response.statusText}`);
  }

  return response.json();
};

export const fetchPostById = async (
  id: string,
): Promise<PostDetailResponse> => {
  const url = new URL(
    endpointPath(endpoints.postDetail.path, { id }),
    window.location.origin,
  );

  const response = await fetch(url.toString(), {
    method: endpoints.postDetail.method,
    headers: {
      'Content-Type': 'application/json',
    },
  });

  if (!response.ok) {
    if (response.status === 404) {
      throw new Error(`Post not found: ${id}`);
    }
    throw new Error(`Failed to fetch post: ${response.statusText}`);
  }

  return response.json();
};
