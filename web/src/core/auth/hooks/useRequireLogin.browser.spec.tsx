import { endpoints } from '@tddwitter/contract/endpoints';
import { StrictMode } from 'react';
import { useNavigate } from 'react-router';
import { mockEndpoint } from 'src/integrations/mockEndpoint';
import { worker } from 'src/integrations/mockServer';
import { untilTestEnds } from 'src/test/heldResponses';
import { renderWithProviders } from 'src/test/renderWithProviders';
import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import { buildAccount } from '../mocks/builders';
import { useRequireLogin } from './useRequireLogin';

interface CallerProps {
  action: () => void;
  onPress: (settled: Promise<void>) => void;
}

const Caller = ({ action, onPress }: CallerProps) => {
  const requireLogin = useRequireLogin();
  const navigate = useNavigate();

  return (
    <>
      <button type="button" onClick={() => onPress(requireLogin(action))}>
        Act
      </button>
      <button type="button" onClick={() => void navigate('/signup')}>
        Leave
      </button>
    </>
  );
};

const holdMe = (status: 200 | 401) => {
  let release: (value: null) => void = () => {};
  const held = new Promise<null>((resolve) => {
    release = resolve;
  });
  worker.use(
    mockEndpoint(endpoints.me, async ({ ok, error }) => {
      await Promise.race([held, untilTestEnds()]);
      return status === 200
        ? ok(buildAccount())
        : error(401, 'UNAUTHENTICATED', 'Unauthorized');
    }),
  );
  return () => release(null);
};

const renderCaller = async () => {
  const action = vi.fn<() => void>();
  const presses: Promise<void>[] = [];
  await renderWithProviders(
    <StrictMode>
      <Caller
        action={action}
        onPress={(settled) => {
          presses.push(settled);
        }}
      />
    </StrictMode>,
  );
  await userEvent.click(page.getByRole('button', { name: 'Act' }));
  return { action, settled: () => Promise.all(presses) };
};

const nextPaint = () =>
  new Promise((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(resolve);
    });
  });

const location = () => page.getByTestId('location');

describe('useRequireLogin', () => {
  it('sends a visitor who is still there to login', async () => {
    const answerMe = holdMe(401);
    const { action, settled } = await renderCaller();

    answerMe();
    await settled();

    await expect.element(location()).toHaveTextContent('/login');
    expect(action).not.toHaveBeenCalled();
  });

  it('leaves a visitor who has moved on where they are', async () => {
    const answerMe = holdMe(401);
    const { action, settled } = await renderCaller();
    await userEvent.click(page.getByRole('button', { name: 'Leave' }));
    await expect.element(location()).toHaveTextContent('/signup');

    answerMe();
    await settled();
    await nextPaint();

    await expect.element(location()).toHaveTextContent('/signup');
    expect(action).not.toHaveBeenCalled();
  });

  it('still runs the action of a logged-in user who has moved on', async () => {
    const answerMe = holdMe(200);
    const { action, settled } = await renderCaller();
    await userEvent.click(page.getByRole('button', { name: 'Leave' }));
    await expect.element(location()).toHaveTextContent('/signup');

    answerMe();
    await settled();

    expect(action).toHaveBeenCalledOnce();
  });
});
