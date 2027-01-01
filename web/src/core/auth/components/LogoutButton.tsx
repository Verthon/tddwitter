import { errorMessageKey } from 'src/core/services/errorMessageKey';
import { useTranslation } from 'src/i18n/useTranslation';
import { Button } from 'src/ui/Button/Button';
import { Text } from 'src/ui/text/Text';

import { useLogout } from '../hooks/useLogout';

export const LogoutButton = () => {
  const { t } = useTranslation();
  const { logout, isPending, error } = useLogout();

  return (
    <div className="mt-auto flex flex-col gap-3">
      {error && (
        <Text as="p" role="alert" size="sm" color="error">
          {t(errorMessageKey(error))}
        </Text>
      )}
      <Button
        variant="outline"
        onClick={() => logout()}
        isDisabled={isPending}
        fullWidth
      >
        {t('core.auth.sidebar.logout')}
      </Button>
    </div>
  );
};
