import { FetchError, ofetch } from 'ofetch';

export const apiFetch = ofetch.create({
  retry: 0,
  credentials: 'include',
});

export const httpStatus = (error: unknown): number | undefined =>
  error instanceof FetchError ? error.status : undefined;
