import { httpStatus } from 'src/api/apiFetch';

export const isSignedOut = (error: unknown): boolean => {
  const status = httpStatus(error);
  return status === 401 || status === 403;
};
