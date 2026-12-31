import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { routesConfig } from 'src/routing/routesConfig';
import { isSignedOut } from '../isSignedOut';
import { meQuery } from '../queries/meQuery';

export const useRequireLogin = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { queryKey } = meQuery();

  return async (action: () => void) => {
    const state = queryClient.getQueryState(queryKey);
    if (!state || state.status === 'pending') {
      await queryClient.prefetchQuery(meQuery());
    }
    if (isSignedOut(queryClient.getQueryState(queryKey)?.error)) {
      void navigate(routesConfig.login);
      return;
    }
    action();
  };
};
