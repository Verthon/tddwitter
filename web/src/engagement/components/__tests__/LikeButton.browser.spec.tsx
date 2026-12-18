import { endpoints } from '@tddwitter/contract/endpoints';
import enEngagement from 'src/engagement/i18n/en.json';
import { mockEndpoint } from 'src/integrations/mockEndpoint';
import { buildLikeMetadata } from 'src/integrations/mocks/engagementBuilders.gen';
import { worker } from 'src/integrations/mockServer';
import { renderWithProviders } from 'src/test/renderWithProviders';
import { describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { LikeButtonComponent as LikeButton } from '../LikeButton';

describe('LikeButton', () => {
  it('renders unfilled heart icon when not liked', async () => {
    worker.use(
      mockEndpoint(endpoints.likeMetadata, ({ ok }) =>
        ok(buildLikeMetadata({ isLiked: false, likeCount: 5 })),
      ),
    );

    await renderWithProviders(<LikeButton postId="test-post-1" />);

    const button = page.getByRole('button', {
      name: enEngagement['engagement.like.ariaLabel'],
    });
    await expect.element(button).toBeVisible();
  });

  it('renders filled heart icon when liked', async () => {
    worker.use(
      mockEndpoint(endpoints.likeMetadata, ({ ok }) =>
        ok(buildLikeMetadata({ isLiked: true, likeCount: 12 })),
      ),
    );

    await renderWithProviders(<LikeButton postId="test-post-2" />);

    const button = page.getByRole('button', {
      name: enEngagement['engagement.unlike.ariaLabel'],
    });
    await expect.element(button).toBeVisible();
  });

  it('toggles like state when clicked', async () => {
    worker.use(
      mockEndpoint(endpoints.likeMetadata, ({ ok }) =>
        ok(buildLikeMetadata({ isLiked: false, likeCount: 3 })),
      ),
      mockEndpoint(endpoints.like, ({ ok }) =>
        ok(buildLikeMetadata({ isLiked: true, likeCount: 4 })),
      ),
    );

    await renderWithProviders(<LikeButton postId="test-post-3" />);

    const button = page.getByRole('button', {
      name: enEngagement['engagement.like.ariaLabel'],
    });
    await expect.element(button).toBeVisible();

    await userEvent.click(button);

    const unlikeButton = page.getByRole('button', {
      name: enEngagement['engagement.unlike.ariaLabel'],
    });
    await expect.element(unlikeButton).toBeVisible();
  });
});
