import { HttpNetworkFrame } from 'msw/experimental';
import { isCommonAssetRequest } from 'msw/utils/is-common-asset-request';
import { afterAll, afterEach, beforeAll } from 'vitest';

import 'src/App.css';
import {
  avatarImageHandler,
  contractViolations,
} from 'src/integrations/mockEndpoint';
import {
  resetHandlers,
  stopMocking,
  worker,
} from 'src/integrations/mockServer';
import { resetMockStores } from 'src/integrations/mockStore';
import { unreachableFocusables } from './focusGuard';
import { releaseHeldResponses } from './heldResponses';

const unhandledRequests: string[] = [];

beforeAll(async () => {
  await worker.start({
    quiet: true,
    onUnhandledFrame: ({ frame, defaults }) => {
      if (
        !(frame instanceof HttpNetworkFrame) ||
        isCommonAssetRequest(frame.data.request)
      ) {
        return;
      }

      const { request } = frame.data;
      const label = `${request.method} ${request.url}`;
      unhandledRequests.push(label);
      defaults.error();
      throw new Error(`Request with no MSW handler: ${label}`);
    },
    serviceWorker: {
      url: '/mockServiceWorker.js',
    },
  });
  worker.use(avatarImageHandler);
});
afterEach(async () => {
  const unreachable: string[] = [];
  try {
    unreachable.push(...(await unreachableFocusables()));
  } finally {
    releaseHeldResponses();
    resetHandlers();
    resetMockStores();
    worker.use(avatarImageHandler);
  }
  const errors = [
    ...unhandledRequests
      .splice(0)
      .map((label) => new Error(`Request with no MSW handler: ${label}`)),
    ...contractViolations.splice(0),
    ...unreachable.map(
      (label) =>
        new Error(`Keyboard focus reaches an element nobody can see: ${label}`),
    ),
  ];
  if (errors.length > 0) {
    throw new AggregateError(
      errors,
      errors.map((error) => error.message).join('\n'),
    );
  }
});
afterAll(() => stopMocking());
