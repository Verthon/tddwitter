import { endpoints } from '@tddwitter/contract/endpoints';
import enCore from 'src/core/i18n/en.json';
import { mockEndpoint } from 'src/integrations/mockEndpoint';
import { worker } from 'src/integrations/mockServer';
import { untilTestEnds } from 'src/test/heldResponses';
import { renderWithProviders } from 'src/test/renderWithProviders';
import { describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import { LogoutButton } from './LogoutButton';

const logoutButton = () =>
  page.getByRole('button', { name: enCore['core.auth.sidebar.logout'] });

describe('LogoutButton', () => {
  it('is disabled while the logout runs', async () => {
    worker.use(
      mockEndpoint(endpoints.logout, async ({ noContent }) => {
        await untilTestEnds();
        return noContent();
      }),
    );
    await renderWithProviders(<LogoutButton />);

    await userEvent.click(logoutButton());

    await expect.element(logoutButton()).toBeDisabled();
  });
});
