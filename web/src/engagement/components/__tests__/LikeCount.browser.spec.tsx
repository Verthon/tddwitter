import { endpoints } from '@tddwitter/contract/endpoints';
import { mockEndpoint } from 'src/integrations/mockEndpoint';
import { buildLikeMetadata } from 'src/integrations/mocks/engagementBuilders.gen';
import { worker } from 'src/integrations/mockServer';
import { renderWithProviders } from 'src/test/renderWithProviders';
import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { LikeCount } from '../LikeCount';

describe('LikeCount', () => {
  it('displays like count with proper formatting', async () => {
    worker.use(
      mockEndpoint(endpoints.likeMetadata, ({ ok }) =>
        ok(buildLikeMetadata({ likeCount: 1230 })),
      ),
    );

    await renderWithProviders(<LikeCount postId="test-post-1" />);

    await expect.element(page.getByText('1,230 likes')).toBeVisible();
  });

  it('displays zero likes correctly', async () => {
    worker.use(
      mockEndpoint(endpoints.likeMetadata, ({ ok }) =>
        ok(buildLikeMetadata({ likeCount: 0 })),
      ),
    );

    await renderWithProviders(<LikeCount postId="test-post-2" />);

    await expect.element(page.getByText('0 likes')).toBeVisible();
  });

  it('displays single like correctly', async () => {
    worker.use(
      mockEndpoint(endpoints.likeMetadata, ({ ok }) =>
        ok(buildLikeMetadata({ isLiked: true, likeCount: 1 })),
      ),
    );

    await renderWithProviders(<LikeCount postId="test-post-3" />);

    await expect.element(page.getByText('1 like')).toBeVisible();
  });
});
