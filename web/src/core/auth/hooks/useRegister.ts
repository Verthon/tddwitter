import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { meQuery } from '../queries/meQuery';
import { registerMutation } from '../queries/registerMutation';

export const useRegister = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { mutate, isPending, error } = useMutation({
    ...registerMutation(),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: meQuery().queryKey });
      void navigate('/');
    },
  });

  return {
    register: mutate,
    isPending,
    error,
  };
};
