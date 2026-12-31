import { useQuery } from '@tanstack/react-query';
import { isSignedOut } from './isSignedOut';
import { meQuery } from './queries/meQuery';
import type { AuthorizationStatus } from './types';

const deriveAuthorizationStatus = (
  isPending: boolean,
  error: unknown,
  id?: number,
): AuthorizationStatus => {
  if (isPending) return 'pending';
  if (isSignedOut(error)) return 'unauthenticated';
  if (id !== undefined) return 'authenticated';
  return error ? 'error' : 'unauthenticated';
};

export const useAuth = () => {
  const { data, isPending, error } = useQuery(meQuery());

  return {
    authorizationStatus: deriveAuthorizationStatus(isPending, error, data?.id),
    id: data?.id,
    username: data?.username,
  };
};
