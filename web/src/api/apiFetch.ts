import { FetchError, ofetch } from 'ofetch';
import * as z from 'zod/mini';

export const apiFetch = ofetch.create({
  retry: 0,
  credentials: 'include',
});

export const httpStatus = (error: unknown): number | undefined =>
  error instanceof FetchError ? error.status : undefined;

export const isClientError = (error: unknown): boolean => {
  const status = httpStatus(error);
  return status !== undefined && status >= 400 && status < 500;
};

const errorCodeBodySchema = z.object({
  error: z.object({ code: z.string() }),
});

export const errorCode = (error: unknown): string | undefined =>
  error instanceof FetchError
    ? errorCodeBodySchema.safeParse(error.data).data?.error.code
    : undefined;
