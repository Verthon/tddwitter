import { useTranslation } from 'src/i18n/useTranslation';
import { useLikeState } from '../hooks/useLikeState';

interface LikeCountProps {
  postId: string;
}

export const LikeCount = ({ postId }: LikeCountProps) => {
  const { t } = useTranslation();
  const { likeCount } = useLikeState(postId);

  return (
    <span className="text-sm text-gray-500">
      {t('engagement.likeCount', { count: likeCount })}
    </span>
  );
};
