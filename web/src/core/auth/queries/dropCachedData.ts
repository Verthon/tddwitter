import type { QueryClient } from '@tanstack/react-query';
import { meQuery } from './meQuery';

export const dropCachedData = async (queryClient: QueryClient) => {
  await queryClient.cancelQueries();
  const me = queryClient.getQueryCache().find({ queryKey: meQuery().queryKey });
  queryClient.removeQueries({ predicate: (query) => query !== me });
};
