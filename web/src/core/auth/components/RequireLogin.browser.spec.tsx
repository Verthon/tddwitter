import { endpoints } from '@tddwitter/contract/endpoints';
import { Link, useNavigate } from 'react-router';
import enCore from 'src/core/i18n/en.json';
import { mockEndpoint } from 'src/integrations/mockEndpoint';
import { worker } from 'src/integrations/mockServer';
import { AppRoutes } from 'src/routing/Routes';
import { renderWithProviders } from 'src/test/renderWithProviders';
import { describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';

const BrowserControls = () => {
  const navigate = useNavigate();

  return (
    <>
      <Link to="/create-post">Open the publish page</Link>
      <button type="button" onClick={() => void navigate(-1)}>
        Go back
      </button>
    </>
  );
};

const timeline = () => page.getByRole('feed', { name: 'Timeline feed' });
const loginTitle = () =>
  page.getByRole('heading', { name: enCore['core.auth.login.title'] });

describe('RequireLogin', () => {
  it('does not lead a visitor back into the redirect to login', async () => {
    worker.use(
      mockEndpoint(endpoints.me, ({ error }) =>
        error(401, 'UNAUTHENTICATED', 'Unauthorized'),
      ),
    );
    await page.viewport(1280, 800);
    await renderWithProviders(
      <>
        <BrowserControls />
        <AppRoutes />
      </>,
      { route: '/', path: '/*' },
    );
    await expect.element(timeline()).toBeVisible();
    await userEvent.click(
      page.getByRole('link', { name: 'Open the publish page' }),
    );
    await expect.element(loginTitle()).toBeVisible();

    await userEvent.click(page.getByRole('button', { name: 'Go back' }));

    await expect.element(timeline()).toBeVisible();
    await expect.element(loginTitle()).not.toBeInTheDocument();
  });
});
