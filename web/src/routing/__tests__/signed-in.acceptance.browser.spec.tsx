import { endpoints } from '@tddwitter/contract/endpoints';
import { Link } from 'react-router';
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
import { beforeEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';

const ADA = { id: 1, username: 'ada_test', email: 'ada@example.test' };
const BEN = { id: 2, username: 'Ben_test', email: 'ben@example.test' };
const POST = buildPost({
  id: 'p1',
  avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=test-user',
  timestamp: '2024-01-20T10:30:00.000Z',
});
const PASSWORD = 'correct-horse-battery';
const API_TEXT = 'technical text of the api';
const LIKE = enEngagement['engagement.like.ariaLabel'];
const UNLIKE = enEngagement['engagement.unlike.ariaLabel'];

const openApp = (route: string) =>
  renderWithProviders(<AppRoutes />, { route, path: '/*' });

const sidebar = () =>
  page.getByRole('complementary', { name: 'Sidebar navigation' }).first();
const heart = (name: string) =>
  page.getByRole('feed').getByRole('button', { name });
const loginTitle = () =>
  page.getByRole('heading', { name: enCore['core.auth.login.title'] });
const signupTitle = () =>
  page.getByRole('heading', { name: enCore['core.auth.register.title'] });
const sidebarLink = (name: string) => sidebar().getByRole('link', { name });
const loginLink = () =>
  sidebar().getByRole('link', { name: enCore['core.auth.sidebar.login'] });
const createPostLink = () =>
  sidebar().getByRole('link', { name: enCore['core.nav.createPost'] });
const publishField = () =>
  page.getByLabelText(enComposer['composer.form.label']);

const wait = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

const pressLogout = () =>
  userEvent.click(
    sidebar().getByRole('button', {
      name: enCore['core.auth.sidebar.logout'],
    }),
  );

const submitLogin = async () => {
  await userEvent.fill(
    page.getByLabelText(enCore['core.auth.login.emailLabel']),
    BEN.email,
  );
  await userEvent.fill(
    page.getByLabelText(enCore['core.auth.login.passwordLabel']),
    PASSWORD,
  );
  await userEvent.click(
    page.getByRole('button', { name: enCore['core.auth.login.submitButton'] }),
  );
};

const submitRegistration = async () => {
  await userEvent.fill(
    page.getByLabelText(enCore['core.auth.register.usernameLabel']),
    BEN.username,
  );
  await userEvent.fill(
    page.getByLabelText(enCore['core.auth.register.emailLabel']),
    BEN.email,
  );
  await userEvent.fill(
    page.getByLabelText(enCore['core.auth.register.passwordLabel']),
    PASSWORD,
  );
  await userEvent.fill(
    page.getByLabelText(enCore['core.auth.register.confirmPasswordLabel']),
    PASSWORD,
  );
  await userEvent.click(
    page.getByRole('button', {
      name: enCore['core.auth.register.submitButton'],
    }),
  );
};

const holdAnswer = () => {
  let release: () => void = () => {};
  const released = new Promise<void>((resolve) => {
    release = resolve;
  });
  return {
    held: () => Promise.race([released, untilTestEnds()]),
    release: () => release(),
  };
};

const answerMeWith = (account: typeof ADA) =>
  worker.use(mockEndpoint(endpoints.me, ({ ok }) => ok(account)));

const answerMeSignedOut = () =>
  worker.use(
    mockEndpoint(endpoints.me, ({ error }) =>
      error(401, 'UNAUTHENTICATED', API_TEXT),
    ),
  );

const failMe = () =>
  worker.use(
    mockEndpoint(endpoints.me, ({ error }) =>
      error(500, 'INTERNAL_ERROR', API_TEXT),
    ),
  );

const answerLikesWith = (isLiked: boolean) =>
  worker.use(
    mockEndpoint(endpoints.likeMetadata, ({ ok }) =>
      ok(buildLikeMetadata({ isLiked, likeCount: 4 })),
    ),
  );

const recordLikes = () => {
  const sent: string[] = [];
  worker.use(
    mockEndpoint(endpoints.like, ({ params, ok }) => {
      sent.push(params.postId);
      return ok(buildLikeMetadata({ isLiked: true, likeCount: 5 }));
    }),
  );
  return sent;
};

const expectUsername = (username: string) =>
  expect.element(sidebar().getByText(username)).toBeVisible();

const expectNoTraceOf = (username: string) =>
  expect.element(page.getByText(username)).not.toBeInTheDocument();

const expectSignedOutNavigation = async () => {
  await expect.element(loginLink()).toBeVisible();
  await expect.element(createPostLink()).not.toBeInTheDocument();
};

beforeEach(async () => {
  await page.viewport(1280, 800);
  worker.use(
    mockEndpoint(endpoints.timeline, ({ ok }) =>
      ok(
        buildTimelinePage({
          items: [POST],
        }),
      ),
    ),
  );
  answerLikesWith(false);
});

describe('See who is logged in', () => {
  it('AC-SIGNEDIN-01: a user sees their own username', async () => {
    answerMeWith(BEN);

    await openApp('/');

    await expect.element(sidebar().getByText(BEN.username)).toBeVisible();
  });
});

describe('Log out from the web app', () => {
  it('AC-SIGNEDIN-02: logging out opens the login page and nothing shows the user any more', async () => {
    const contentTypes: Array<string | null> = [];
    answerMeWith(ADA);
    worker.use(
      mockEndpoint(endpoints.logout, ({ request, noContent }) => {
        contentTypes.push(request.headers.get('Content-Type'));
        answerMeSignedOut();
        return noContent();
      }),
    );
    await openApp('/');
    await expectUsername(ADA.username);

    await pressLogout();

    await expect.element(loginTitle()).toBeVisible();
    await expectSignedOutNavigation();
    await expectNoTraceOf(ADA.username);
    expect(contentTypes).toEqual(['application/json']);
  });

  it('AC-SIGNEDIN-03: the likes of the user are forgotten', async () => {
    answerMeWith(ADA);
    answerLikesWith(true);
    worker.use(
      mockEndpoint(endpoints.logout, ({ noContent }) => {
        answerMeSignedOut();
        answerLikesWith(false);
        return noContent();
      }),
    );
    await openApp('/');
    await expect.element(heart(UNLIKE)).toBeVisible();
    await pressLogout();
    await expect.element(loginTitle()).toBeVisible();

    await userEvent.click(
      sidebar().getByRole('link', { name: enCore['core.nav.home'] }),
    );

    await expect.element(heart(LIKE)).toBeVisible();
    await expect.element(heart(UNLIKE)).not.toBeInTheDocument();
  });

  const expectStillLoggedIn = async () => {
    await expect
      .element(sidebar().getByRole('alert'))
      .toHaveTextContent(enCore['core.error.generic']);
    await expectUsername(ADA.username);
    await expect.element(heart(LIKE)).toBeVisible();
    await expect.element(loginTitle()).not.toBeInTheDocument();
  };

  const logOutWithSuccess = async () => {
    worker.use(
      mockEndpoint(endpoints.logout, ({ noContent }) => {
        answerMeSignedOut();
        return noContent();
      }),
    );
    await pressLogout();
  };

  it('AC-SIGNEDIN-04: a logout the api fails is named, the user stays logged in and can try again', async () => {
    answerMeWith(ADA);
    worker.use(
      mockEndpoint(endpoints.logout, ({ error }) =>
        error(500, 'INTERNAL_ERROR', API_TEXT),
      ),
    );
    await openApp('/');

    await pressLogout();

    await expectStillLoggedIn();
    await logOutWithSuccess();
    await expect.element(loginTitle()).toBeVisible();
    await expectNoTraceOf(ADA.username);
  });

  it('AC-SIGNEDIN-04: a logout without a connection is named, the user stays logged in and can try again', async () => {
    answerMeWith(ADA);
    worker.use(
      mockEndpoint(endpoints.logout, ({ networkError }) => networkError()),
    );
    await openApp('/');

    await pressLogout();

    await expectStillLoggedIn();
    await logOutWithSuccess();
    await expect.element(loginTitle()).toBeVisible();
    await expectNoTraceOf(ADA.username);
  });
});

describe('Act without a login', () => {
  it('AC-SIGNEDIN-05: a visitor who likes a post is sent to login', async () => {
    answerMeSignedOut();
    const likes = recordLikes();
    await openApp('/');

    await userEvent.click(heart(LIKE));

    await expect.element(loginTitle()).toBeVisible();
    expect(likes).toEqual([]);
  });

  it('AC-SIGNEDIN-06: a like pressed before the app knows who is there waits, and then leads to login', async () => {
    let answer: () => void = () => {};
    const answered = new Promise<void>((resolve) => {
      answer = resolve;
    });
    worker.use(
      mockEndpoint(endpoints.me, async ({ error }) => {
        await Promise.race([answered, untilTestEnds()]);
        return error(401, 'UNAUTHENTICATED', API_TEXT);
      }),
    );
    const likes = recordLikes();
    await openApp('/');

    await userEvent.click(heart(LIKE));
    await wait(300);
    expect(likes).toEqual([]);
    answer();

    await expect.element(loginTitle()).toBeVisible();
    expect(likes).toEqual([]);
  });

  it('AC-SIGNEDIN-07: a visitor who opens the publish page is sent to login', async () => {
    answerMeSignedOut();

    await openApp('/create-post');

    await expect.element(loginTitle()).toBeVisible();
    await expect.element(publishField()).not.toBeInTheDocument();
  });

  it('AC-SIGNEDIN-08: logging in after a refused like opens the home page and does not repeat the like', async () => {
    answerMeSignedOut();
    const likes = recordLikes();
    worker.use(
      mockEndpoint(endpoints.login, ({ ok }) => {
        answerMeWith(BEN);
        return ok(BEN);
      }),
    );
    await openApp('/');
    await userEvent.click(heart(LIKE));
    await expect.element(loginTitle()).toBeVisible();

    await submitLogin();

    await expectUsername(BEN.username);
    await expect.element(heart(LIKE)).toBeVisible();
    await wait(300);
    expect(likes).toEqual([]);
  });

  it('AC-SIGNEDIN-09: the publish page stays open when the app cannot find out who is logged in', async () => {
    failMe();

    await openApp('/create-post');

    await expect.element(publishField()).toBeVisible();
    await expect.element(loginTitle()).not.toBeInTheDocument();
  });
});

describe('Switch accounts', () => {
  const loginAsBen = () =>
    worker.use(
      mockEndpoint(endpoints.login, ({ ok }) => {
        failMe();
        return ok(BEN);
      }),
    );

  it('AC-SIGNEDIN-10: a login over another account shows the new one, also when it cannot be loaded again', async () => {
    answerMeWith(ADA);
    loginAsBen();
    await openApp('/login');
    await expectUsername(ADA.username);

    await submitLogin();

    await expect.element(heart(LIKE)).toBeVisible();
    await expectUsername(BEN.username);
    await expectNoTraceOf(ADA.username);
  });

  it('AC-SIGNEDIN-11: an answer about the old account that arrives late changes nothing', async () => {
    let answer: () => void = () => {};
    const answered = new Promise<void>((resolve) => {
      answer = resolve;
    });
    let requests = 0;
    worker.use(
      mockEndpoint(endpoints.me, async ({ ok }) => {
        requests += 1;
        if (requests > 1) return ok(BEN);
        await Promise.race([answered, untilTestEnds()]);
        return ok(ADA);
      }),
      mockEndpoint(endpoints.login, ({ ok }) => ok(BEN)),
    );
    await openApp('/login');
    await expect.poll(() => requests).toBe(1);

    await submitLogin();
    await expectUsername(BEN.username);
    answer();
    await wait(300);

    await expectUsername(BEN.username);
    await expectNoTraceOf(ADA.username);
  });

  it('AC-SIGNEDIN-12: the likes of the old account are forgotten', async () => {
    answerMeWith(ADA);
    answerLikesWith(true);
    worker.use(
      mockEndpoint(endpoints.login, ({ ok }) => {
        answerMeWith(BEN);
        answerLikesWith(false);
        return ok(BEN);
      }),
    );
    await renderWithProviders(
      <>
        <Link to="/login">Switch account</Link>
        <AppRoutes />
      </>,
      { route: '/', path: '/*' },
    );
    await expect.element(heart(UNLIKE)).toBeVisible();
    await userEvent.click(page.getByRole('link', { name: 'Switch account' }));

    await submitLogin();

    await expect.element(heart(LIKE)).toBeVisible();
    await expect.element(heart(UNLIKE)).not.toBeInTheDocument();
  });

  it('AC-SIGNEDIN-13: registering over another account shows the new one, also when it cannot be loaded again', async () => {
    answerMeWith(ADA);
    worker.use(
      mockEndpoint(endpoints.register, ({ ok }) => {
        failMe();
        return ok(BEN, 201);
      }),
    );
    await openApp('/signup');
    await expectUsername(ADA.username);

    await submitRegistration();

    await expect.element(heart(LIKE)).toBeVisible();
    await expectUsername(BEN.username);
    await expectNoTraceOf(ADA.username);
  });
});

describe('Leave before the answer', () => {
  it('AC-SIGNEDIN-14: a visitor who opens another page while the login runs stays there, logged in', async () => {
    const answer = holdAnswer();
    answerMeSignedOut();
    worker.use(
      mockEndpoint(endpoints.login, async ({ ok }) => {
        await answer.held();
        answerMeWith(BEN);
        return ok(BEN);
      }),
    );
    await openApp('/login');
    await submitLogin();
    await userEvent.click(
      sidebarLink(enCore['core.auth.sidebar.createAccount']),
    );
    await expect.element(signupTitle()).toBeVisible();

    answer.release();

    await expectUsername(BEN.username);
    await wait(300);
    await expect.element(signupTitle()).toBeVisible();
  });

  it('AC-SIGNEDIN-15: a visitor who opens another page while the registration runs stays there, logged in', async () => {
    const answer = holdAnswer();
    answerMeSignedOut();
    worker.use(
      mockEndpoint(endpoints.register, async ({ ok }) => {
        await answer.held();
        answerMeWith(BEN);
        return ok(BEN, 201);
      }),
    );
    await openApp('/signup');
    await submitRegistration();
    await userEvent.click(loginLink());
    await expect.element(loginTitle()).toBeVisible();

    answer.release();

    await expectUsername(BEN.username);
    await wait(300);
    await expect.element(loginTitle()).toBeVisible();
  });

  it('AC-SIGNEDIN-16: a user who opens another page while the logout runs stays there, without their likes', async () => {
    const answer = holdAnswer();
    answerMeWith(ADA);
    answerLikesWith(true);
    worker.use(
      mockEndpoint(endpoints.logout, async ({ noContent }) => {
        await answer.held();
        answerMeSignedOut();
        answerLikesWith(false);
        return noContent();
      }),
    );
    await openApp('/signup');
    await expectUsername(ADA.username);
    await pressLogout();
    await userEvent.click(sidebarLink(enCore['core.nav.home']));
    await expect.element(heart(UNLIKE)).toBeVisible();

    answer.release();

    await expectSignedOutNavigation();
    await expect.element(heart(LIKE)).toBeVisible();
    await wait(300);
    await expect.element(heart(LIKE)).toBeVisible();
    await expect.element(heart(UNLIKE)).not.toBeInTheDocument();
    await expect.element(loginTitle()).not.toBeInTheDocument();
    await expectNoTraceOf(ADA.username);
  });
});
