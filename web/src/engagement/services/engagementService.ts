import { endpoints } from '@tddwitter/contract/endpoints';
import { endpointPath } from '@tddwitter/contract/http';
import type { LikeMetadata } from '../types';

export const fetchLikeMetadata = async (
  postId: string,
): Promise<LikeMetadata> => {
  const url = new URL(
    endpointPath(endpoints.likeMetadata.path, { postId }),
    window.location.origin,
  );

  const response = await fetch(url.toString(), {
    method: endpoints.likeMetadata.method,
    headers: {
      'Content-Type': 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch like metadata: ${response.statusText}`);
  }

  return response.json();
};

export const likePost = async (postId: string): Promise<LikeMetadata> => {
  const url = new URL(
    endpointPath(endpoints.like.path, { postId }),
    window.location.origin,
  );

  const response = await fetch(url.toString(), {
    method: endpoints.like.method,
    headers: {
      'Content-Type': 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error(`Failed to like post: ${response.statusText}`);
  }

  return response.json();
};

export const unlikePost = async (postId: string): Promise<LikeMetadata> => {
  const url = new URL(
    endpointPath(endpoints.unlike.path, { postId }),
    window.location.origin,
  );

  const response = await fetch(url.toString(), {
    method: endpoints.unlike.method,
    headers: {
      'Content-Type': 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error(`Failed to unlike post: ${response.statusText}`);
  }

  return response.json();
};
