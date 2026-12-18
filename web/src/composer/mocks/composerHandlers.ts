import { endpoints } from '@tddwitter/contract/endpoints';
import { dateService } from 'src/core/services/dateService';
import { mockEndpoint } from 'src/integrations/mockEndpoint';
import { addPost } from 'src/integrations/mocks/postStore';
import { buildPost } from 'src/integrations/mocks/timelineBuilders.gen';

export const createComposerHandler = () =>
  mockEndpoint(endpoints.createPost, async ({ request, ok }) => {
    const { content } = await request.json();

    return ok(
      addPost(
        buildPost({
          id: crypto.randomUUID(),
          avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=test-user',
          username: 'test-user',
          content,
          timestamp: dateService.toISOString(),
        }),
      ),
      201,
    );
  });
