import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { loginMutation } from '../queries/loginMutation';
import { meQuery } from '../queries/meQuery';

export const useLogin = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { mutate, isPending, error } = useMutation({
    ...loginMutation(),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: meQuery().queryKey });
      void navigate('/');
    },
  });

  return {
    login: mutate,
    isPending,
    error,
  };
};
