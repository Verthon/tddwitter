import { onlineManager, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router';
import { routesConfig } from 'src/routing/routesConfig';
import { isSignedOut } from '../isSignedOut';
import { meQuery } from '../queries/meQuery';

export const useRequireLogin = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { queryKey } = meQuery();
  const isMounted = useRef(false);

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  return async (action: () => void) => {
    const state = queryClient.getQueryState(queryKey);
    const isUnanswered = !state || state.status === 'pending';
    if (isUnanswered && onlineManager.isOnline()) {
      await queryClient.prefetchQuery(meQuery());
    }
    if (isSignedOut(queryClient.getQueryState(queryKey)?.error)) {
      if (isMounted.current) {
        void navigate(routesConfig.login);
      }
      return;
    }
    action();
  };
};
