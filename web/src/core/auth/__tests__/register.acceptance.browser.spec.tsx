import { endpoints } from '@tddwitter/contract/endpoints';
import enCore from 'src/core/i18n/en.json';
import { mockEndpoint } from 'src/integrations/mockEndpoint';
import { worker } from 'src/integrations/mockServer';
import { AppRoutes } from 'src/routing/Routes';
import { renderWithProviders } from 'src/test/renderWithProviders';
import { beforeEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';

const USERNAME = 'New_user1';
const EMAIL = 'new-user@example.test';
const PASSWORD = 'correct-horse-b';
const ACCOUNT = { id: 7, username: USERNAME, email: EMAIL };

const field = (name: 'username' | 'email' | 'password' | 'confirmPassword') =>
  page.getByLabelText(enCore[`core.auth.register.${name}Label`]);

const submitForm = async ({
  username = USERNAME,
  password = PASSWORD,
} = {}) => {
  await renderWithProviders(<AppRoutes />, { route: '/signup', path: '/*' });
  await userEvent.fill(field('username'), username);
  await userEvent.fill(field('email'), EMAIL);
  await userEvent.fill(field('password'), password);
  await userEvent.fill(field('confirmPassword'), password);
  await userEvent.click(
    page.getByRole('button', {
      name: enCore['core.auth.register.submitButton'],
    }),
  );
};

const recordRegistrations = () => {
  const bodies: unknown[] = [];
  worker.use(
    mockEndpoint(endpoints.register, async ({ request, ok }) => {
      bodies.push(await request.json());
      return ok(ACCOUNT, 201);
    }),
  );
  return bodies;
};

const timeline = () => page.getByRole('feed', { name: 'Timeline feed' });

beforeEach(async () => {
  await page.viewport(1280, 800);
});

describe('Register from the web app', () => {
  it('AC-REGISTER-11: a new user lands on the timeline, signed in', async () => {
    const bodies: unknown[] = [];
    let isSignedIn = false;
    let signedOutAnswers = 0;
    worker.use(
      mockEndpoint(endpoints.me, ({ ok, error }) => {
        if (isSignedIn) return ok(ACCOUNT);
        signedOutAnswers += 1;
        return error(401, 'UNAUTHENTICATED', 'Unauthorized');
      }),
      mockEndpoint(endpoints.register, async ({ request, ok }) => {
        bodies.push(await request.json());
        await expect.poll(() => signedOutAnswers).toBeGreaterThan(0);
        isSignedIn = true;
        return ok(ACCOUNT, 201);
      }),
    );

    await submitForm();

    await expect.element(timeline()).toBeVisible();
    expect(bodies).toEqual([
      { username: USERNAME, email: EMAIL, password: PASSWORD },
    ]);
    await expect
      .element(
        page.getByRole('link', { name: enCore['core.nav.createPost'] }).first(),
      )
      .toBeVisible();
    await expect
      .element(
        page.getByRole('link', {
          name: enCore['core.auth.sidebar.login'],
          exact: true,
        }),
      )
      .not.toBeInTheDocument();
  });

  it('AC-REGISTER-12: a username that is taken is named, and nothing typed is lost', async () => {
    worker.use(
      mockEndpoint(endpoints.register, ({ error }) =>
        error(409, 'USERNAME_TAKEN', 'technical text of the api'),
      ),
    );

    await submitForm();

    await expect
      .element(page.getByRole('alert'))
      .toHaveTextContent(enCore['core.error.usernameTaken']);
    await expect.element(field('username')).toHaveValue(USERNAME);
    await expect.element(field('email')).toHaveValue(EMAIL);
    await expect.element(field('password')).toHaveValue(PASSWORD);
    await expect.element(field('confirmPassword')).toHaveValue(PASSWORD);
  });

  const submitRefusedUsername = async (username: string) => {
    const bodies = recordRegistrations();

    await submitForm({ username });

    await expect
      .element(
        page.getByText(enCore['core.auth.register.error.usernameFormat']),
      )
      .toBeVisible();
    await expect.element(field('username')).toBeInvalid();
    return bodies;
  };

  it('AC-REGISTER-13: a username of 2 characters is refused before it is sent', async () => {
    const sent = await submitRefusedUsername('an');

    expect(sent).toEqual([]);
  });

  it('AC-REGISTER-13: a username of 16 characters is refused before it is sent', async () => {
    const sent = await submitRefusedUsername('a'.repeat(16));

    expect(sent).toEqual([]);
  });

  it('AC-REGISTER-13: a username with a dash is refused before it is sent', async () => {
    const sent = await submitRefusedUsername('anna-1');

    expect(sent).toEqual([]);
  });

  it('AC-REGISTER-14: a password of 14 characters is refused before it is sent', async () => {
    const bodies = recordRegistrations();

    await submitForm({ password: 'a'.repeat(14) });

    await expect
      .element(
        page.getByText(enCore['core.auth.register.error.passwordMinLength']),
      )
      .toBeVisible();
    expect(bodies).toEqual([]);
  });

  it('AC-REGISTER-14: a password of 15 characters is sent', async () => {
    const bodies = recordRegistrations();

    await submitForm({ password: 'a'.repeat(15) });

    await expect.poll(() => bodies.length).toBe(1);
  });

  it('AC-REGISTER-15: a password of 129 characters is refused before it is sent', async () => {
    const bodies = recordRegistrations();

    await submitForm({ password: 'a'.repeat(129) });

    await expect
      .element(
        page.getByText(enCore['core.auth.register.error.passwordMaxLength']),
      )
      .toBeVisible();
    expect(bodies).toEqual([]);
  });
});
