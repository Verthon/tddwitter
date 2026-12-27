import { QueryErrorResetBoundary } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { useLocation } from 'react-router';
import { useTranslation } from 'src/i18n/useTranslation';
import { Button } from 'src/ui/Button/Button';
import { Text } from 'src/ui/text/Text';

interface PageErrorBoundaryProps {
  message: string;
  children: ReactNode;
}

export const PageErrorBoundary = ({
  message,
  children,
}: PageErrorBoundaryProps) => {
  const { t } = useTranslation();
  const { pathname } = useLocation();

  return (
    <QueryErrorResetBoundary>
      {({ reset }) => (
        <ErrorBoundary
          onReset={reset}
          resetKeys={[pathname]}
          fallbackRender={({ resetErrorBoundary }) => (
            <div
              role="alert"
              className="flex flex-col items-center justify-center py-8 gap-3"
            >
              <Text size="sm" color="error">
                {message}
              </Text>
              <Button
                onClick={() => resetErrorBoundary()}
                variant="outline"
                size="sm"
              >
                {t('core.error.tryAgain')}
              </Button>
            </div>
          )}
        >
          {children}
        </ErrorBoundary>
      )}
    </QueryErrorResetBoundary>
  );
};
