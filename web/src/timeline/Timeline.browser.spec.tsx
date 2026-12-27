import { endpoints } from '@tddwitter/contract/endpoints';
import enEngagement from 'src/engagement/i18n/en.json';
import { mockEndpoint } from 'src/integrations/mockEndpoint';
import { buildPost } from 'src/integrations/mocks/buildPost';
import { buildTimelinePage } from 'src/integrations/mocks/buildTimelinePage';
import { worker } from 'src/integrations/mockServer';
import { AppRoutes } from 'src/routing/Routes';
import { renderWithProviders } from 'src/test/renderWithProviders';
import enTimeline from 'src/timeline/i18n/en.json';
import { timelineMockItems } from 'src/timeline/mocks/fixtures';
import { describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import Timeline from './Timeline';

const feed = () => page.getByRole('feed', { name: 'Timeline feed' });

const wait = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

const scrollToEnd = () =>
  window.scrollTo({
    top: document.documentElement.scrollHeight,
    behavior: 'instant',
  });

describe('Timeline', () => {
  it('loads timeline items automatically on scroll in mobile viewport', async () => {
    await page.viewport(414, 896);

    await renderWithProviders(<Timeline />);

    await expect.poll(() => feed().getByRole('listitem').length).toBe(10);
    await expect
      .element(page.getByText(enTimeline['timeline.endOfTimeline']))
      .not.toBeInTheDocument();

    window.scrollTo({
      top: document.documentElement.scrollHeight,
      behavior: 'instant',
    });

    await expect
      .poll(() => feed().getByRole('listitem').length)
      .toBe(timelineMockItems.length);

    const lastItem = timelineMockItems[timelineMockItems.length - 1];
    await expect
      .element(
        feed().getByRole('listitem').filter({ hasText: lastItem.username }),
      )
      .toBeVisible();
    await expect
      .element(page.getByText(enTimeline['timeline.endOfTimeline']))
      .toBeVisible();
  });

  it('should display the details when list item is clicked', async () => {
    await page.viewport(414, 896);

    await renderWithProviders(<AppRoutes />, { path: '/*' });

    const [firstPost] = timelineMockItems;
    await userEvent.click(feed().getByRole('listitem').first());

    await expect
      .element(
        page.getByRole('heading', {
          name: enTimeline['postDetail.title'],
        }),
      )
      .toBeVisible();
    await expect.element(feed()).not.toBeInTheDocument();
    await expect.element(page.getByText(firstPost.content)).toBeVisible();
  });

  it('likes a post from the list without opening it', async () => {
    await page.viewport(414, 896);

    await renderWithProviders(<AppRoutes />, { path: '/*' });

    const firstItem = feed().getByRole('listitem').first();
    await userEvent.click(
      firstItem.getByRole('button', {
        name: enEngagement['engagement.like.ariaLabel'],
      }),
    );

    await expect
      .element(
        firstItem.getByRole('button', {
          name: enEngagement['engagement.unlike.ariaLabel'],
        }),
      )
      .toBeVisible();
    await expect.element(feed()).toBeInTheDocument();
  });

  it('offers another try when the timeline answers 404', async () => {
    worker.use(
      mockEndpoint(endpoints.timeline, ({ error }) =>
        error(404, 'NOT_FOUND', 'technical text of the api'),
      ),
    );

    await renderWithProviders(<Timeline />);

    await expect
      .element(page.getByRole('alert'))
      .toMatchTextContent(new RegExp(enTimeline['timeline.error']));
    await expect
      .element(
        page.getByRole('button', { name: enTimeline['timeline.tryAgain'] }),
      )
      .toBeVisible();
  });

  it('does not ask for failed older posts again when the reader returns to the end', async () => {
    await page.viewport(414, 896);
    let olderRequests = 0;
    worker.use(
      mockEndpoint(endpoints.timeline, ({ request, ok, error }) => {
        if (!new URL(request.url).searchParams.has('cursor')) {
          return ok(
            buildTimelinePage({
              items: Array.from({ length: 10 }, (_, index) =>
                buildPost({
                  id: `new-${index}`,
                  avatar:
                    'https://api.dicebear.com/7.x/avataaars/svg?seed=test-user',
                }),
              ),
              nextCursor: 'older',
            }),
          );
        }
        olderRequests += 1;
        return error(500, 'INTERNAL_ERROR', 'technical text of the api');
      }),
    );
    await renderWithProviders(<Timeline />);
    await expect.poll(() => feed().getByRole('listitem').length).toBe(10);
    scrollToEnd();
    await expect
      .element(page.getByRole('alert'))
      .toMatchTextContent(new RegExp(enTimeline['timeline.olderFailed']));

    window.scrollTo({ top: 0, behavior: 'instant' });
    await wait(200);
    scrollToEnd();
    await wait(500);

    expect(olderRequests).toBe(1);
    await userEvent.click(
      page.getByRole('button', { name: enTimeline['timeline.tryAgain'] }),
    );
    await expect.poll(() => olderRequests).toBe(2);
  });

  it('shows no small message to a signed-out visitor', async () => {
    await page.viewport(1280, 800);
    let meRequests = 0;
    worker.use(
      mockEndpoint(endpoints.me, ({ error }) => {
        meRequests += 1;
        return error(401, 'UNAUTHENTICATED', 'technical text of the api');
      }),
    );

    await renderWithProviders(<AppRoutes />, { path: '/*' });

    await expect.poll(() => meRequests).toBeGreaterThan(0);
    await expect.poll(() => feed().getByRole('listitem').length).toBe(10);
    await wait(500);
    expect(page.getByRole('dialog').length).toBe(0);
  });
});
