import { endpoints } from '@tddwitter/contract/endpoints';
import { dateService } from 'src/core/services/dateService';
import { mockEndpoint } from 'src/integrations/mockEndpoint';
import type { CreatePostRequest } from '../types';
import { buildCreatedPost } from './builders';

export const createComposerHandler = () =>
  mockEndpoint(endpoints.createPost, async ({ request, ok }) => {
    const body = (await request.json()) as CreatePostRequest;

    return ok(
      buildCreatedPost({
        id: crypto.randomUUID(),
        content: body.content,
        timestamp: dateService.toISOString(),
      }),
      201,
    );
  });
