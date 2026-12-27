import { useQuery } from '@tanstack/react-query';
import { httpStatus } from 'src/api/apiFetch';
import { meQuery } from './queries/meQuery';
import type { AuthorizationStatus } from './types';

const deriveAuthorizationStatus = (
  isPending: boolean,
  error: unknown,
  id?: number,
): AuthorizationStatus => {
  if (isPending) return 'pending';
  const status = httpStatus(error);
  if (status === 401 || status === 403) return 'unauthenticated';
  if (id !== undefined) return 'authenticated';
  return error ? 'error' : 'unauthenticated';
};

export const useAuth = () => {
  const { data, isPending, error } = useQuery(meQuery());

  return {
    authorizationStatus: deriveAuthorizationStatus(isPending, error, data?.id),
    id: data?.id,
  };
};
