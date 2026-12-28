import { endpoints } from '@tddwitter/contract/endpoints';
import enCore from 'src/core/i18n/en.json';
import { mockEndpoint } from 'src/integrations/mockEndpoint';
import { worker } from 'src/integrations/mockServer';
import { renderWithProviders } from 'src/test/renderWithProviders';
import { describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import RegisterPage from './RegisterPage';

const usernameField = () =>
  page.getByLabelText(enCore['core.auth.register.usernameLabel']);
const emailField = () =>
  page.getByLabelText(enCore['core.auth.register.emailLabel']);
const passwordField = () =>
  page.getByLabelText(enCore['core.auth.register.passwordLabel']);
const confirmPasswordField = () =>
  page.getByLabelText(enCore['core.auth.register.confirmPasswordLabel']);
const submitButton = () =>
  page.getByRole('button', { name: enCore['core.auth.register.submitButton'] });

describe('RegisterPage', () => {
  it('redirects to homepage after successful registration', async () => {
    await renderWithProviders(<RegisterPage />, { route: '/signup' });

    await userEvent.fill(usernameField(), 'johndoe');
    await userEvent.fill(emailField(), 'john@example.com');
    await userEvent.fill(passwordField(), 'correct-horse-battery');
    await userEvent.fill(confirmPasswordField(), 'correct-horse-battery');
    await userEvent.click(submitButton());

    await expect.element(page.getByTestId('location')).toHaveTextContent('/');
  });

  it('asks again who is logged in when another account was logged in before', async () => {
    let email = 'old@example.com';
    const answered: string[] = [];
    worker.use(
      mockEndpoint(endpoints.me, ({ ok }) => {
        answered.push(email);
        return ok({ id: 1, email });
      }),
      mockEndpoint(endpoints.register, async ({ request, ok }) => {
        ({ email } = await request.json());
        return ok({ id: 2, email }, 201);
      }),
    );
    await renderWithProviders(<RegisterPage />, { route: '/signup' });
    await expect.poll(() => answered).toEqual(['old@example.com']);

    await userEvent.fill(usernameField(), 'johndoe');
    await userEvent.fill(emailField(), 'john@example.com');
    await userEvent.fill(passwordField(), 'correct-horse-battery');
    await userEvent.fill(confirmPasswordField(), 'correct-horse-battery');
    await userEvent.click(submitButton());

    await expect.element(page.getByTestId('location')).toHaveTextContent('/');
    expect(answered).toEqual(['old@example.com', 'john@example.com']);
  });

  it('displays validation error for invalid email', async () => {
    await renderWithProviders(<RegisterPage />, { route: '/signup' });

    await userEvent.fill(usernameField(), 'johndoe');
    await userEvent.fill(emailField(), 'invalidemail');
    await userEvent.fill(passwordField(), 'correct-horse-battery');
    await userEvent.fill(confirmPasswordField(), 'correct-horse-battery');
    await userEvent.click(submitButton());

    await expect.element(emailField()).toBeInvalid();
    await expect.element(page.getByTestId('location')).not.toBeInTheDocument();
  });

  it('displays validation error for missing required fields', async () => {
    await renderWithProviders(<RegisterPage />, { route: '/signup' });

    await userEvent.click(submitButton());

    await expect.element(usernameField()).toBeInvalid();
    await expect.element(emailField()).toBeInvalid();
    await expect.element(passwordField()).toBeInvalid();
    await expect.element(confirmPasswordField()).toBeInvalid();
  });
});
