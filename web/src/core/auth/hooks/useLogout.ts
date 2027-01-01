import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { routesConfig } from 'src/routing/routesConfig';
import { dropCachedData } from '../queries/dropCachedData';
import { logoutMutation } from '../queries/logoutMutation';
import { meQuery } from '../queries/meQuery';

export const useLogout = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { mutate, isPending, error } = useMutation({
    ...logoutMutation(),
    onSuccess: async () => {
      await dropCachedData(queryClient);
      void queryClient.resetQueries({ queryKey: meQuery().queryKey });
    },
  });

  const logout = () =>
    mutate(undefined, {
      onSuccess: () => void navigate(routesConfig.login),
    });

  return {
    logout,
    isPending,
    error,
  };
};
