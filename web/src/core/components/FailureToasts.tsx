import { Toast } from '@base-ui/react/toast';
import { XMarkIcon } from '@heroicons/react/24/outline';
import { type ReactNode, useEffect } from 'react';
import {
  type FailureToastData,
  failureToastManager,
  forgetFailureToasts,
} from 'src/api/failureToasts';
import { useTranslation } from 'src/i18n/useTranslation';

const isFailureToastData = (data: object): data is FailureToastData =>
  'messageKey' in data;

const FailureToastList = () => {
  const { t } = useTranslation();
  const { toasts } = Toast.useToastManager();

  useEffect(() => forgetFailureToasts, []);

  return (
    <Toast.Portal>
      <Toast.Viewport className="fixed top-4 left-1/2 z-50 flex w-80 -translate-x-1/2 flex-col gap-2">
        {toasts.map((toast) => (
          <Toast.Root
            key={toast.id}
            toast={toast}
            className="rounded-lg bg-gray-900 p-3 text-sm text-white shadow-lg data-[limited]:hidden"
          >
            <Toast.Content className="flex items-start justify-between gap-3">
              <Toast.Title className="text-sm font-medium">
                {toast.data &&
                  isFailureToastData(toast.data) &&
                  t(toast.data.messageKey)}
              </Toast.Title>
              <Toast.Close
                aria-label={t('core.error.dismiss')}
                className="cursor-pointer"
              >
                <XMarkIcon className="size-4" aria-hidden="true" />
              </Toast.Close>
            </Toast.Content>
          </Toast.Root>
        ))}
      </Toast.Viewport>
    </Toast.Portal>
  );
};

export const FailureToasts = ({ children }: { children: ReactNode }) => (
  <Toast.Provider toastManager={failureToastManager}>
    {children}
    <FailureToastList />
  </Toast.Provider>
);
