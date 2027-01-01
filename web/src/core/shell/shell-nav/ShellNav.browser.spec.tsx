import enCore from 'src/core/i18n/en.json';
import { renderWithProviders } from 'src/test/renderWithProviders';
import { describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import { ShellNav } from './ShellNav';

const focus = (element: Element) => {
  if (element instanceof HTMLElement) {
    element.focus();
  }
};

describe('ShellNav - header for application shell', () => {
  it('should open the sidebar menu upon clicking on the hamburger menu', async () => {
    await page.viewport(414, 896);
    await renderWithProviders(<ShellNav />);

    const sidebar = page
      .getByRole('complementary', { name: 'Sidebar navigation' })
      .getByRole('link', { name: enCore['core.nav.home'] });
    await expect.element(sidebar).not.toBeInViewport();

    await userEvent.click(
      page.getByRole('button', { name: enCore['core.toggleMenu'] }),
    );

    await expect.element(sidebar).toBeInViewport({ ratio: 1 });
  });

  it('keeps the closed drawer out of keyboard reach until it is opened', async () => {
    await page.viewport(414, 896);
    await renderWithProviders(<ShellNav />);
    const drawer = page.getByRole('complementary', {
      name: 'Sidebar navigation',
    });
    const controls = [
      drawer.getByRole('link', { name: enCore['core.nav.home'] }),
      drawer.getByRole('button', { name: enCore['core.auth.sidebar.logout'] }),
    ];

    for (const control of controls) {
      await expect.element(control).toBeInTheDocument();
      focus(control.element());
      await expect.element(control).not.toHaveFocus();
    }

    await userEvent.click(
      page.getByRole('button', { name: enCore['core.toggleMenu'] }),
    );

    for (const control of controls) {
      focus(control.element());
      await expect.element(control).toHaveFocus();
    }
  });
});
