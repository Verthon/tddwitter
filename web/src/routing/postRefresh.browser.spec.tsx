import { endpoints } from '@tddwitter/contract/endpoints';
import enComposer from 'src/composer/i18n/en.json';
import enCore from 'src/core/i18n/en.json';
import { mockEndpoint } from 'src/integrations/mockEndpoint';
import { buildPost } from 'src/integrations/mocks/buildPost';
import { buildTimelinePage } from 'src/integrations/mocks/buildTimelinePage';
import { worker } from 'src/integrations/mockServer';
import { AppRoutes } from 'src/routing/Routes';
import { renderWithProviders } from 'src/test/renderWithProviders';
import enTimeline from 'src/timeline/i18n/en.json';
import { describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';

const post = buildPost({
  id: 'p1',
  avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=test-user',
  content: 'The post itself',
  timestamp: '2024-01-20T10:30:00.000Z',
});

const openThePost = () =>
  userEvent.click(page.getByRole('feed').getByRole('listitem').first());

const openLoadedPostThenRefreshWith = async (
  status: number,
  code: 'NOT_FOUND' | 'INTERNAL_ERROR',
) => {
  await page.viewport(1280, 800);
  worker.use(
    mockEndpoint(endpoints.timeline, ({ ok }) =>
      ok(buildTimelinePage({ items: [post] })),
    ),
    mockEndpoint(endpoints.postDetail, ({ ok }) => ok(post)),
  );
  await renderWithProviders(<AppRoutes />, { path: '/*' });
  await openThePost();
  await expect
    .element(
      page.getByRole('heading', { name: enTimeline['postDetail.title'] }),
    )
    .toBeVisible();
  await expect.element(page.getByText(post.content)).toBeVisible();

  await userEvent.click(
    page.getByRole('link', { name: enCore['core.nav.createPost'] }).first(),
  );
  await userEvent.fill(
    page.getByLabelText(enComposer['composer.form.label']),
    'A post that makes the loaded post stale',
  );
  await userEvent.click(
    page.getByRole('button', { name: enComposer['composer.button.tweet'] }),
  );
  worker.use(
    mockEndpoint(endpoints.postDetail, ({ error }) =>
      error(status, code, 'technical text of the api'),
    ),
  );
  await openThePost();
};

describe('PostDetailPage with a post that was loaded before', () => {
  it('says the post is not found once the api answers 404', async () => {
    await openLoadedPostThenRefreshWith(404, 'NOT_FOUND');

    await expect
      .element(page.getByRole('alert'))
      .toHaveTextContent(enTimeline['postDetail.notFound']);
    await expect.element(page.getByText(post.content)).not.toBeInTheDocument();
    await expect
      .element(
        page.getByRole('button', { name: enTimeline['timeline.tryAgain'] }),
      )
      .not.toBeInTheDocument();
    expect(page.getByRole('dialog').length).toBe(0);
  });

  it('keeps the post with a small message when the refresh fails otherwise', async () => {
    await openLoadedPostThenRefreshWith(500, 'INTERNAL_ERROR');

    await expect
      .element(
        page.getByRole('dialog', { name: enCore['core.error.refreshFailed'] }),
      )
      .toBeVisible();
    await expect.element(page.getByText(post.content)).toBeVisible();
    await expect.element(page.getByRole('alert')).not.toBeInTheDocument();
  });
});
