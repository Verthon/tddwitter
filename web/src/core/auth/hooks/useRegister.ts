import { useMutation } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { registerMutation } from '../queries/registerMutation';

export const useRegister = () => {
  const navigate = useNavigate();

  const { mutate, isPending, error } = useMutation({
    ...registerMutation(),
    onSuccess: () => {
      void navigate('/');
    },
  });

  return {
    register: mutate,
    isPending,
    error,
  };
};
