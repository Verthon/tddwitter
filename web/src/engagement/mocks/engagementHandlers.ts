import { endpoints } from '@tddwitter/contract/endpoints';
import { mockEndpoint } from 'src/integrations/mockEndpoint';
import { getLikeMetadata, toggleLike } from './likeStore';

export const createEngagementHandlers = () => [
  mockEndpoint(endpoints.likeMetadata, ({ params, ok }) =>
    ok(getLikeMetadata(params.postId)),
  ),

  mockEndpoint(endpoints.like, ({ params, ok, error }) => {
    const metadata = toggleLike(params.postId);
    return metadata.isLiked
      ? ok(metadata)
      : error(400, 'VALIDATION_FAILED', 'Post was already liked');
  }),

  mockEndpoint(endpoints.unlike, ({ params, ok, error }) => {
    const metadata = toggleLike(params.postId);
    return metadata.isLiked
      ? error(400, 'VALIDATION_FAILED', 'Post was not liked')
      : ok(metadata);
  }),
];
