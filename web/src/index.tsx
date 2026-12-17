import React from 'react';
import ReactDOM from 'react-dom/client';
import { ErrorBoundary } from 'react-error-boundary';
import { BrowserRouter } from 'react-router';
import { QueryProvider } from './api/QueryProvider';
import { App } from './App';
import { DisasterRecovery } from './core/components/DisasterRecovery';
import { I18nProvider } from './i18n/I18nProvider';
const enableMocking = async (): Promise<void> => {
  if (import.meta.env.PUBLIC_MOCK === 'true') {
    const { startMocking } = await import('./integrations/mockServer');
    await startMocking();
  }
};

void enableMocking().then(() => {
  const rootEl = document.getElementById('root');
  if (rootEl) {
    const root = ReactDOM.createRoot(rootEl);
    root.render(
      <React.StrictMode>
        <I18nProvider>
          <ErrorBoundary FallbackComponent={DisasterRecovery}>
            <BrowserRouter>
              <QueryProvider>
                <App />
              </QueryProvider>
            </BrowserRouter>
          </ErrorBoundary>
        </I18nProvider>
      </React.StrictMode>,
    );
  }
});
