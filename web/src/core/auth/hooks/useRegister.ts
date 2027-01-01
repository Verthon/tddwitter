import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { dropCachedData } from '../queries/dropCachedData';
import { meQuery } from '../queries/meQuery';
import { registerMutation } from '../queries/registerMutation';

export const useRegister = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { mutate, isPending, error } = useMutation({
    ...registerMutation(),
    onSuccess: async (account) => {
      await dropCachedData(queryClient);
      queryClient.setQueryData(meQuery().queryKey, account);
    },
  });

  const register = (values: Parameters<typeof mutate>[0]) =>
    mutate(values, { onSuccess: () => void navigate('/') });

  return {
    register,
    isPending,
    error,
  };
};
