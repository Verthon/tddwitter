import type { QueryClient } from '@tanstack/react-query';
import { meQuery } from './meQuery';

export const dropCachedData = async (queryClient: QueryClient) => {
  await queryClient.cancelQueries();
  const me = queryClient.getQueryCache().find({ queryKey: meQuery().queryKey });
  const isNotMe = (query: unknown) => query !== me;
  queryClient.removeQueries({ type: 'inactive', predicate: isNotMe });
  void queryClient.resetQueries({ type: 'active', predicate: isNotMe });
};
