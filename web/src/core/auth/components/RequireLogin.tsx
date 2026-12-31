import { type ReactNode, useState } from 'react';
import { Navigate } from 'react-router';
import { routesConfig } from 'src/routing/routesConfig';
import { PageLoader } from 'src/ui/PageLoader/PageLoader';

import { useAuth } from '../useAuth';

interface RequireLoginProps {
  children: ReactNode;
}

export const RequireLogin = ({ children }: RequireLoginProps) => {
  const { authorizationStatus } = useAuth();
  const [isOpen, setIsOpen] = useState(false);

  if (
    !isOpen &&
    (authorizationStatus === 'authenticated' || authorizationStatus === 'error')
  ) {
    setIsOpen(true);
  }

  if (isOpen) {
    return <>{children}</>;
  }

  if (authorizationStatus === 'unauthenticated') {
    return <Navigate to={routesConfig.login} replace />;
  }

  return <PageLoader />;
};
