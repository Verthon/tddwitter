import { QueryClient } from '@tanstack/react-query';
import { core } from 'zod/mini';

import { httpStatus } from './apiFetch';

const maxRetries = 3;

export const shouldRetry = (failureCount: number, error: unknown): boolean => {
  if (error instanceof core.$ZodError) {
    return false;
  }
  const status = httpStatus(error);
  if (status !== undefined && status >= 400 && status < 500) {
    return false;
  }
  return failureCount < maxRetries;
};

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: shouldRetry,
      staleTime: 60_000,
    },
  },
});
