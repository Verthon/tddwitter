import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { dropCachedData } from '../queries/dropCachedData';
import { loginMutation } from '../queries/loginMutation';
import { meQuery } from '../queries/meQuery';

export const useLogin = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { mutate, isPending, error } = useMutation({
    ...loginMutation(),
    onSuccess: async (account) => {
      await dropCachedData(queryClient);
      queryClient.setQueryData(meQuery().queryKey, account);
      void navigate('/');
    },
  });

  return {
    login: mutate,
    isPending,
    error,
  };
};
