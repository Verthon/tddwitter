import {
  QueryCache,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import { type PropsWithChildren, useMemo } from 'react';

import { queryClient } from 'src/api/queryClient';
import { I18nProvider } from 'src/i18n/I18nProvider';

export const TestQueryProvider = ({ children }: PropsWithChildren) => {
  const client = useMemo(
    () =>
      new QueryClient({
        queryCache: new QueryCache(queryClient.getQueryCache().config),
        defaultOptions: {
          ...queryClient.getDefaultOptions(),
          queries: {
            ...queryClient.getDefaultOptions().queries,
            retry: false,
          },
        },
      }),
    [],
  );
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
};

export const TestI18nProvider = ({ children }: PropsWithChildren) => (
  <I18nProvider>{children}</I18nProvider>
);
