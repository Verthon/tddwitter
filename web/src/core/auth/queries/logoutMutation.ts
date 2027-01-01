import { mutationOptions } from '@tanstack/react-query';
import { logout } from '../services/logout';

export const logoutMutation = () =>
  mutationOptions({
    mutationFn: () => logout(),
    networkMode: 'always',
  });
