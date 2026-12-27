import { endpoints } from '@tddwitter/contract/endpoints';
import { FetchError } from 'ofetch';
import { describe, expect, it } from 'vitest';

import { shouldRetry } from './queryClient';

const httpError = (status: number) => {
  const error = new FetchError(`HTTP ${status}`);
  error.status = status;
  return error;
};

describe('shouldRetry', () => {
  it('never retries a 4xx', () => {
    expect(shouldRetry(0, httpError(404))).toBe(false);
    expect(shouldRetry(0, httpError(401))).toBe(false);
  });

  it('retries a 5xx up to 3 times', () => {
    expect(shouldRetry(2, httpError(503))).toBe(true);
    expect(shouldRetry(3, httpError(503))).toBe(false);
  });

  it('retries a network error up to 3 times', () => {
    expect(shouldRetry(0, new TypeError('Failed to fetch'))).toBe(true);
    expect(shouldRetry(3, new TypeError('Failed to fetch'))).toBe(false);
  });

  it('never retries a response that breaks the contract', () => {
    const { error } = endpoints.postDetail.response.safeParse({});

    expect(error).toBeDefined();
    expect(shouldRetry(0, error)).toBe(false);
  });
});
