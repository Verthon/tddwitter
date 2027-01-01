import { type Query, QueryCache, QueryClient } from '@tanstack/react-query';
import { core } from 'zod/mini';

import { httpStatus, isClientError } from './apiFetch';
import { showFailureToast } from './failureToasts';

const maxRetries = 3;

export const shouldRetry = (failureCount: number, error: unknown): boolean => {
  if (error instanceof core.$ZodError) {
    return false;
  }
  if (isClientError(error)) {
    return false;
  }
  return failureCount < maxRetries;
};

export const detailQuery = {
  throwOnError: false,
  meta: { isDetail: true },
} as const;

export const throwsToBoundary = (
  _: unknown,
  query: { state: { data: unknown } },
): boolean => query.state.data === undefined;

const reportFailure = (
  error: unknown,
  query: Pick<Query<unknown, unknown, unknown>, 'state' | 'meta'>,
): void => {
  if (query.meta?.isDetail) {
    if (!isClientError(error)) {
      showFailureToast('core.error.generic');
    }
    return;
  }
  if (query.meta?.showsNotFound && httpStatus(error) === 404) {
    return;
  }
  if (query.state.data !== undefined && !query.state.fetchMeta?.fetchMore) {
    showFailureToast('core.error.refreshFailed');
  }
};

export const queryClient = new QueryClient({
  queryCache: new QueryCache({ onError: reportFailure }),
  defaultOptions: {
    queries: {
      retry: shouldRetry,
      staleTime: 60_000,
      throwOnError: throwsToBoundary,
    },
    mutations: { networkMode: 'always' },
  },
});
