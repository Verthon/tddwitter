import { Toast } from '@base-ui/react/toast';

export type FailureMessageKey =
  | 'core.error.generic'
  | 'core.error.refreshFailed';

export interface FailureToastData {
  messageKey: FailureMessageKey;
}

export const failureToastManager = Toast.createToastManager();

const shown = new Set<FailureMessageKey>();

export const showFailureToast = (messageKey: FailureMessageKey): void => {
  if (shown.has(messageKey)) {
    return;
  }
  shown.add(messageKey);
  failureToastManager.add<FailureToastData>({
    id: messageKey,
    data: { messageKey },
    onRemove: () => {
      shown.delete(messageKey);
    },
  });
};

export const forgetFailureToasts = (): void => shown.clear();
