import { onlineManager } from '@tanstack/react-query';
import { endpoints } from '@tddwitter/contract/endpoints';
import type { Post } from '@tddwitter/contract/timeline';
import enComposer from 'src/composer/i18n/en.json';
import enCore from 'src/core/i18n/en.json';
import enEngagement from 'src/engagement/i18n/en.json';
import { mockEndpoint } from 'src/integrations/mockEndpoint';
import { buildLikeMetadata } from 'src/integrations/mocks/buildLikeMetadata';
import { buildPost } from 'src/integrations/mocks/buildPost';
import { buildTimelinePage } from 'src/integrations/mocks/buildTimelinePage';
import { worker } from 'src/integrations/mockServer';
import { AppRoutes } from 'src/routing/Routes';
import { untilTestEnds } from 'src/test/heldResponses';
import { renderWithProviders } from 'src/test/renderWithProviders';
import { replyWithUnknownCode } from 'src/test/replyWithUnknownCode';
import enTimeline from 'src/timeline/i18n/en.json';
import { beforeEach, describe, expect, it, onTestFinished } from 'vitest';
import { page, userEvent } from 'vitest/browser';

const API_TEXT = 'technical text of the api';
const GENERIC = enCore['core.error.generic'];
const TRY_AGAIN = enTimeline['timeline.tryAgain'];

const aPost = (overrides: Partial<Post>) =>
  buildPost({
    avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=test-user',
    username: 'test-user',
    timestamp: '2024-01-20T10:30:00.000Z',
    ...overrides,
  });

const openApp = (route: string) =>
  renderWithProviders(<AppRoutes />, { route, path: '/*' });

const alert = () => page.getByRole('alert');
const smallMessages = () => page.getByRole('dialog');
const feed = () => page.getByRole('feed', { name: 'Timeline feed' });
const posts = () => feed().getByRole('listitem');
const tryAgain = () => page.getByRole('button', { name: TRY_AGAIN });
const homeLink = () =>
  page.getByRole('link', { name: enCore['core.nav.home'] }).first();

const expectNoApiText = () =>
  expect
    .element(page.getByText(API_TEXT, { exact: false }))
    .not.toBeInTheDocument();

const wait = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

beforeEach(async () => {
  await page.viewport(1280, 800);
});

describe('Register with a failure', () => {
  const EMAIL = 'new-user@example.test';
  const PASSWORD = 'correct-horse-battery';
  const ACCOUNT = { id: 1, username: 'new_user', email: EMAIL };

  const field = (name: 'username' | 'email' | 'password' | 'confirmPassword') =>
    page.getByLabelText(enCore[`core.auth.register.${name}Label`]);
  const submit = () =>
    userEvent.click(
      page.getByRole('button', {
        name: enCore['core.auth.register.submitButton'],
      }),
    );

  const fillAndSubmit = async () => {
    await openApp('/signup');
    await userEvent.fill(field('username'), 'new_user');
    await userEvent.fill(field('email'), EMAIL);
    await userEvent.fill(field('password'), PASSWORD);
    await userEvent.fill(field('confirmPassword'), PASSWORD);
    await submit();
  };

  const expectFieldsKept = async () => {
    await expect.element(field('username')).toHaveValue('new_user');
    await expect.element(field('email')).toHaveValue(EMAIL);
    await expect.element(field('password')).toHaveValue(PASSWORD);
    await expect.element(field('confirmPassword')).toHaveValue(PASSWORD);
  };

  it('AC-WEBERRORS-01: an email that is already used is named, and nothing typed is lost', async () => {
    worker.use(
      mockEndpoint(endpoints.register, ({ error }) =>
        error(409, 'EMAIL_TAKEN', API_TEXT),
      ),
    );

    await fillAndSubmit();

    await expect
      .element(alert())
      .toHaveTextContent(enCore['core.error.emailTaken']);
    await expectFieldsKept();
    await expectNoApiText();
  });

  it('AC-WEBERRORS-02: a failure of the api shows the general text, and nothing typed is lost', async () => {
    worker.use(
      mockEndpoint(endpoints.register, ({ error }) =>
        error(500, 'INTERNAL_ERROR', API_TEXT),
      ),
    );

    await fillAndSubmit();

    await expect.element(alert()).toHaveTextContent(GENERIC);
    await expectFieldsKept();
    await expectNoApiText();
  });

  it('AC-WEBERRORS-02: a lost connection shows the general text, and nothing typed is lost', async () => {
    worker.use(
      mockEndpoint(endpoints.register, ({ networkError }) => networkError()),
    );

    await fillAndSubmit();

    await expect.element(alert()).toHaveTextContent(GENERIC);
    await expectFieldsKept();
  });

  it('AC-WEBERRORS-03: pressing the button again after a failure registers with the same data', async () => {
    const bodies: unknown[] = [];
    worker.use(
      mockEndpoint(endpoints.register, async ({ request, ok, error }) => {
        bodies.push(await request.json());
        return bodies.length === 1
          ? error(500, 'INTERNAL_ERROR', API_TEXT)
          : ok(ACCOUNT, 201);
      }),
    );
    await fillAndSubmit();
    await expect.element(alert()).toHaveTextContent(GENERIC);

    await submit();

    await expect.element(posts().first()).toBeVisible();
    const sent = { username: 'new_user', email: EMAIL, password: PASSWORD };
    expect(bodies).toEqual([sent, sent]);
  });

  it('AC-WEBERRORS-04: a code the web does not know shows the general text', async () => {
    worker.use(replyWithUnknownCode(endpoints.register, API_TEXT));

    await fillAndSubmit();

    await expect.element(alert()).toHaveTextContent(GENERIC);
    await expectNoApiText();
  });
});

describe('Publish with a failure', () => {
  const TEXT = 'A text that must not get lost';

  const textField = () =>
    page.getByLabelText(enComposer['composer.form.label']);
  const publish = () =>
    userEvent.click(
      page.getByRole('button', { name: enComposer['composer.button.tweet'] }),
    );

  it('AC-WEBERRORS-05: a failure shows the general text and keeps the written text', async () => {
    worker.use(
      mockEndpoint(endpoints.createPost, ({ error }) =>
        error(500, 'INTERNAL_ERROR', API_TEXT),
      ),
    );
    await openApp('/create-post');
    await userEvent.fill(textField(), TEXT);

    await publish();

    await expect.element(alert()).toHaveTextContent(GENERIC);
    await expect.element(textField()).toHaveValue(TEXT);
    await expectNoApiText();
  });

  it('AC-WEBERRORS-06: pressing the button again after a failure publishes the same text', async () => {
    const bodies: unknown[] = [];
    worker.use(
      mockEndpoint(endpoints.createPost, async ({ request, ok, error }) => {
        bodies.push(await request.json());
        return bodies.length === 1
          ? error(500, 'INTERNAL_ERROR', API_TEXT)
          : ok(aPost({ content: TEXT }), 201);
      }),
    );
    await openApp('/create-post');
    await userEvent.fill(textField(), TEXT);
    await publish();
    await expect.element(alert()).toHaveTextContent(GENERIC);

    await publish();

    await expect.element(posts().first()).toBeVisible();
    expect(bodies).toEqual([{ content: TEXT }, { content: TEXT }]);
  });
});

describe('Like with a failure', () => {
  const LIKE = enEngagement['engagement.like.ariaLabel'];
  const UNLIKE = enEngagement['engagement.unlike.ariaLabel'];

  const firstPost = () => posts().first();
  const heart = (name: string) => firstPost().getByRole('button', { name });

  it('AC-WEBERRORS-07: a failed like leaves the heart as it was and says so in that post only', async () => {
    worker.use(
      mockEndpoint(endpoints.like, ({ error }) =>
        error(500, 'INTERNAL_ERROR', API_TEXT),
      ),
    );
    await openApp('/');

    await userEvent.click(heart(LIKE));

    await expect
      .element(firstPost().getByRole('alert'))
      .toHaveTextContent(GENERIC);
    await expect.element(heart(LIKE)).toBeVisible();
    expect(alert().length).toBe(1);
    await expectNoApiText();
  });

  it('AC-WEBERRORS-08: a like that cannot be taken back stays, and the post says so', async () => {
    worker.use(
      mockEndpoint(endpoints.likeMetadata, ({ ok }) =>
        ok(buildLikeMetadata({ isLiked: true, likeCount: 4 })),
      ),
      mockEndpoint(endpoints.unlike, ({ error }) =>
        error(500, 'INTERNAL_ERROR', API_TEXT),
      ),
    );
    await openApp('/');

    await userEvent.click(heart(UNLIKE));

    await expect
      .element(firstPost().getByRole('alert'))
      .toHaveTextContent(GENERIC);
    await expect.element(heart(UNLIKE)).toBeVisible();
    await expectNoApiText();
  });

  it('AC-WEBERRORS-09: a like that works the second time removes the message', async () => {
    let attempts = 0;
    worker.use(
      mockEndpoint(endpoints.like, ({ ok, error }) => {
        attempts += 1;
        return attempts === 1
          ? error(500, 'INTERNAL_ERROR', API_TEXT)
          : ok(buildLikeMetadata({ isLiked: true, likeCount: 1 }));
      }),
    );
    await openApp('/');
    await userEvent.click(heart(LIKE));
    await expect.element(firstPost().getByRole('alert')).toBeVisible();

    await userEvent.click(heart(LIKE));

    await expect.element(heart(UNLIKE)).toBeVisible();
    await expect.element(alert()).not.toBeInTheDocument();
  });
});

describe('Read with a failure', () => {
  const onePage = buildTimelinePage({
    items: [aPost({ id: 'p1', content: 'The only post' })],
  });

  const expectTimelineFailure = async () => {
    await expect
      .element(alert())
      .toMatchTextContent(new RegExp(enTimeline['timeline.error']));
    await expect.element(homeLink()).toBeVisible();
    await expectNoApiText();
  };

  const tryAgainWithSuccess = async () => {
    worker.use(mockEndpoint(endpoints.timeline, ({ ok }) => ok(onePage)));
    await userEvent.click(tryAgain());
  };

  it('AC-WEBERRORS-10: a timeline that cannot load says so and loads on the next try', async () => {
    worker.use(
      mockEndpoint(endpoints.timeline, ({ error }) =>
        error(500, 'INTERNAL_ERROR', API_TEXT),
      ),
    );

    await openApp('/');

    await expectTimelineFailure();
    await tryAgainWithSuccess();
    await expect.element(page.getByText('The only post')).toBeVisible();
    await expect.element(alert()).not.toBeInTheDocument();
  });

  it('AC-WEBERRORS-10: a timeline request that is refused says so and loads on the next try', async () => {
    worker.use(
      mockEndpoint(endpoints.timeline, ({ error }) =>
        error(400, 'VALIDATION_FAILED', API_TEXT),
      ),
    );

    await openApp('/');

    await expectTimelineFailure();
    await tryAgainWithSuccess();
    await expect.element(page.getByText('The only post')).toBeVisible();
    await expect.element(alert()).not.toBeInTheDocument();
  });

  it('AC-WEBERRORS-10: a timeline without a connection says so and loads on the next try', async () => {
    worker.use(
      mockEndpoint(endpoints.timeline, ({ networkError }) => networkError()),
    );

    await openApp('/');

    await expectTimelineFailure();
    await tryAgainWithSuccess();
    await expect.element(page.getByText('The only post')).toBeVisible();
    await expect.element(alert()).not.toBeInTheDocument();
  });

  it('AC-WEBERRORS-11: a post that cannot load says so and loads on the next try', async () => {
    worker.use(
      mockEndpoint(endpoints.postDetail, ({ error }) =>
        error(500, 'INTERNAL_ERROR', API_TEXT),
      ),
    );
    await openApp('/post/p1');
    await expect
      .element(alert())
      .toMatchTextContent(new RegExp(enTimeline['postDetail.error']));
    await expect.element(homeLink()).toBeVisible();
    await expectNoApiText();

    worker.use(
      mockEndpoint(endpoints.postDetail, ({ ok }) =>
        ok(aPost({ id: 'p1', content: 'The post itself' })),
      ),
    );
    await userEvent.click(tryAgain());

    await expect.element(page.getByText('The post itself')).toBeVisible();
    await expect.element(alert()).not.toBeInTheDocument();
  });

  it('AC-WEBERRORS-12: a post that does not exist is called not found, without another try', async () => {
    worker.use(
      mockEndpoint(endpoints.postDetail, ({ error }) =>
        error(404, 'NOT_FOUND', API_TEXT),
      ),
    );

    await openApp('/post/missing');

    await expect
      .element(alert())
      .toHaveTextContent(enTimeline['postDetail.notFound']);
    await expect.element(tryAgain()).not.toBeInTheDocument();
    await expectNoApiText();
  });

  it('AC-WEBERRORS-13: posts stay on screen when a refresh fails, with one small message', async () => {
    await openApp('/');
    await expect.poll(() => posts().length).toBe(10);
    let refreshes = 0;
    worker.use(
      mockEndpoint(endpoints.timeline, ({ error }) => {
        refreshes += 1;
        return error(500, 'INTERNAL_ERROR', API_TEXT);
      }),
    );

    await userEvent.click(
      page.getByRole('link', { name: enCore['core.nav.createPost'] }).first(),
    );
    await userEvent.fill(
      page.getByLabelText(enComposer['composer.form.label']),
      'A post that makes the timeline refresh',
    );
    await userEvent.click(
      page.getByRole('button', { name: enComposer['composer.button.tweet'] }),
    );

    await expect.poll(() => refreshes).toBeGreaterThan(0);
    await expect
      .element(
        page.getByRole('dialog', { name: enCore['core.error.refreshFailed'] }),
      )
      .toBeVisible();
    expect(smallMessages().length).toBe(1);
    expect(posts().length).toBe(10);
    await expect.element(alert()).not.toBeInTheDocument();
    await expectNoApiText();
  });

  it('AC-WEBERRORS-14: older posts that fail keep the list, wait for the reader, and load on the next try', async () => {
    let olderRequests = 0;
    let isBroken = true;
    worker.use(
      mockEndpoint(endpoints.timeline, ({ request, ok, error }) => {
        if (!new URL(request.url).searchParams.has('cursor')) {
          return ok(
            buildTimelinePage({
              items: Array.from({ length: 10 }, (_, index) =>
                aPost({ id: `new-${index}` }),
              ),
              nextCursor: 'older',
            }),
          );
        }
        olderRequests += 1;
        return isBroken
          ? error(500, 'INTERNAL_ERROR', API_TEXT)
          : ok(
              buildTimelinePage({
                items: [aPost({ id: 'old', content: 'An older post' })],
              }),
            );
      }),
    );
    await openApp('/');
    await expect.poll(() => posts().length).toBe(10);

    window.scrollTo({
      top: document.documentElement.scrollHeight,
      behavior: 'instant',
    });

    await expect
      .element(alert())
      .toMatchTextContent(new RegExp(enTimeline['timeline.olderFailed']));
    expect(posts().length).toBe(10);
    await wait(500);
    expect(olderRequests).toBe(1);
    expect(smallMessages().length).toBe(0);
    await expectNoApiText();

    isBroken = false;
    await userEvent.click(tryAgain());

    await expect.element(page.getByText('An older post')).toBeVisible();
    expect(posts().length).toBe(11);
    await expect.element(alert()).not.toBeInTheDocument();
  });

  it('AC-WEBERRORS-15: posts are readable when no like count loads, with one small message', async () => {
    let failures = 0;
    worker.use(
      mockEndpoint(endpoints.likeMetadata, ({ error }) => {
        failures += 1;
        return error(500, 'INTERNAL_ERROR', API_TEXT);
      }),
    );

    await openApp('/');

    await expect.poll(() => failures).toBeGreaterThanOrEqual(10);
    await expect
      .element(page.getByRole('dialog', { name: GENERIC }))
      .toBeVisible();
    await wait(300);
    expect(smallMessages().length).toBe(1);
    expect(posts().length).toBe(10);
    await expect.element(alert()).not.toBeInTheDocument();
    await expectNoApiText();
  });
});

describe('Act while offline', () => {
  const EMAIL = 'user@example.test';
  const PASSWORD = 'correct-horse-battery';
  const LIKE = enEngagement['engagement.like.ariaLabel'];

  const emailField = () =>
    page.getByLabelText(enCore['core.auth.login.emailLabel']);
  const passwordField = () =>
    page.getByLabelText(enCore['core.auth.login.passwordLabel']);
  const firstPost = () => posts().first();
  const heart = () => firstPost().getByRole('button', { name: LIKE });

  const goOffline = () => {
    onTestFinished(() => onlineManager.setOnline(true));
    onlineManager.setOnline(false);
  };

  const loseConnectionOf = (
    endpoint: typeof endpoints.login | typeof endpoints.like,
  ) => {
    const attempts: string[] = [];
    worker.use(
      mockEndpoint(endpoint, ({ request, networkError }) => {
        attempts.push(request.url);
        return networkError();
      }),
    );
    return attempts;
  };

  const expectNotSentAfterReconnecting = async (attempts: string[]) => {
    const before = attempts.length;
    onlineManager.setOnline(true);
    await wait(300);
    expect(attempts.length).toBe(before);
  };

  const expectFailedLike = async (attempts: string[]) => {
    await expect
      .element(firstPost().getByRole('alert'))
      .toHaveTextContent(GENERIC);
    await expect.element(heart()).toBeVisible();
    await expectNotSentAfterReconnecting(attempts);
    await expect.element(heart()).toBeVisible();
  };

  it('AC-WEBERRORS-16: a login without a connection fails at once and is not sent later', async () => {
    const attempts = loseConnectionOf(endpoints.login);
    await openApp('/login');
    await userEvent.fill(emailField(), EMAIL);
    await userEvent.fill(passwordField(), PASSWORD);
    goOffline();

    await userEvent.click(
      page.getByRole('button', {
        name: enCore['core.auth.login.submitButton'],
      }),
    );

    await expect.element(alert()).toHaveTextContent(GENERIC);
    await expect.element(emailField()).toHaveValue(EMAIL);
    await expect.element(passwordField()).toHaveValue(PASSWORD);
    await expectNotSentAfterReconnecting(attempts);
  });

  it('AC-WEBERRORS-17: a like without a connection fails at once and is not sent later', async () => {
    const attempts = loseConnectionOf(endpoints.like);
    await openApp('/');
    await expect
      .element(
        page
          .getByRole('button', { name: enCore['core.auth.sidebar.logout'] })
          .first(),
      )
      .toBeVisible();
    await expect.element(heart()).toBeVisible();
    goOffline();

    await userEvent.click(heart());

    await expectFailedLike(attempts);
  });

  it('AC-WEBERRORS-18: a like without a connection fails at once when the app does not know yet who is there', async () => {
    worker.use(
      mockEndpoint(endpoints.me, async ({ networkError }) => {
        await untilTestEnds();
        return networkError();
      }),
    );
    const attempts = loseConnectionOf(endpoints.like);
    await openApp('/');
    await expect.element(heart()).toBeVisible();
    goOffline();

    await userEvent.click(heart());

    await expectFailedLike(attempts);
  });
});
