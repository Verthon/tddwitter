import { HeartIcon as HeartOutline } from '@heroicons/react/24/outline';
import { HeartIcon as HeartSolid } from '@heroicons/react/24/solid';
import { useTranslation } from 'src/i18n/useTranslation';
import { IconButton } from '../../ui/IconButton/IconButton';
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

  const ariaLabel = isLiked
    ? t('engagement.unlike.ariaLabel')
    : t('engagement.like.ariaLabel');

  const handleClick = () => {
    if (isLiked) {
      unlike.mutate();
    } else {
      like.mutate();
    }
  };

  return (
    <IconButton variant="ghost" ariaLabel={ariaLabel} onClick={handleClick}>
      {isLiked ? (
        <HeartSolid className="h-6 w-6 text-red-600" aria-hidden="true" />
      ) : (
        <HeartOutline className="h-6 w-6" aria-hidden="true" />
      )}
    </IconButton>
  );
};
