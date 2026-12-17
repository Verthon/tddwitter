import { isCommonAssetRequest } from 'msw';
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

const unhandledRequests: string[] = [];

beforeAll(async () => {
  await worker.start({
    quiet: true,
    onUnhandledRequest: (request, print) => {
      if (isCommonAssetRequest(request)) {
        return;
      }

      unhandledRequests.push(`${request.method} ${request.url}`);
      print.error();
    },
    serviceWorker: {
      url: '/mockServiceWorker.js',
    },
  });
  worker.use(avatarImageHandler);
});
afterEach(() => {
  resetHandlers();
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
