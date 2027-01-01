import { HeartIcon as HeartOutline } from '@heroicons/react/24/outline';
import { HeartIcon as HeartSolid } from '@heroicons/react/24/solid';
import { useRequireLogin } from 'src/core/auth/hooks/useRequireLogin';
import { errorMessageKey } from 'src/core/services/errorMessageKey';
import { useTranslation } from 'src/i18n/useTranslation';
import { IconButton } from '../../ui/IconButton/IconButton';
import { Text } from '../../ui/text/Text';
import { useLike } from '../hooks/useLike';
import { useLikeState } from '../hooks/useLikeState';
import { useUnlike } from '../hooks/useUnlike';

interface LikeButtonProps {
  postId: string;
}

export const LikeButtonComponent = ({ postId }: LikeButtonProps) => {
  const { t } = useTranslation();
  const { isLiked } = useLikeState(postId);
  const like = useLike(postId);
  const unlike = useUnlike(postId);
  const requireLogin = useRequireLogin();

  const ariaLabel = isLiked
    ? t('engagement.unlike.ariaLabel')
    : t('engagement.like.ariaLabel');

  const error = like.error ?? unlike.error;

  const handleClick = () => {
    like.reset();
    unlike.reset();
    void requireLogin(() => {
      if (isLiked) {
        unlike.mutate();
      } else {
        like.mutate();
      }
    });
  };

  return (
    <div className="flex items-center gap-2">
      <IconButton variant="ghost" ariaLabel={ariaLabel} onClick={handleClick}>
        {isLiked ? (
          <HeartSolid className="h-6 w-6 text-red-600" aria-hidden="true" />
        ) : (
          <HeartOutline className="h-6 w-6" aria-hidden="true" />
        )}
      </IconButton>
      {error && (
        <Text role="alert" size="sm" color="error">
          {t(errorMessageKey(error))}
        </Text>
      )}
    </div>
  );
};
