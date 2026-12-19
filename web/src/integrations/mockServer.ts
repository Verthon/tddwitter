import { setupWorker } from 'msw/browser';
import { HttpNetworkFrame } from 'msw/experimental';
import { isCommonAssetRequest } from 'msw/utils/is-common-asset-request';
import { createComposerHandler } from 'src/composer/mocks/composerHandlers';
import { createAuthHandlers } from 'src/core/auth/mocks/authHandlers';
import { createEngagementHandlers } from 'src/engagement/mocks/engagementHandlers';
import {
  createPostDetailHandler,
  createTimelineHandler,
} from 'src/timeline/mocks/timelineHandlers';
import { generatedHandlers } from './mocks/generatedHandlers.gen';

const handlers = [
  createTimelineHandler(),
  createPostDetailHandler(),
  ...createAuthHandlers(),
  createComposerHandler(),
  ...createEngagementHandlers(),
  ...generatedHandlers,
];

export const worker = setupWorker(...handlers);

export const startMocking = async (): Promise<void> => {
  await worker.start({
    onUnhandledFrame: ({ frame, defaults }) => {
      if (
        !(frame instanceof HttpNetworkFrame) ||
        isCommonAssetRequest(frame.data.request)
      ) {
        return;
      }

      defaults.warn();
    },
    serviceWorker: {
      url: '/mockServiceWorker.js',
    },
  });
};

export const stopMocking = async (): Promise<void> => {
  await worker.stop();
};

export const resetHandlers = (): void => {
  worker.resetHandlers();
};
