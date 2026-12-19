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
afterEach(() => {
  resetHandlers();
  resetMockStores();
  worker.use(avatarImageHandler);
  const unhandled = unhandledRequests.splice(0);
  if (unhandled.length > 0) {
    throw new Error(`Requests with no MSW handler:\n${unhandled.join('\n')}`);
  }
  const violations = contractViolations.splice(0);
  if (violations.length > 0) {
    throw new AggregateError(
      violations,
      violations.map((violation) => violation.message).join('\n'),
    );
  }
});
afterAll(() => stopMocking());
