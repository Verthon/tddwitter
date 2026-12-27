import { ArrowLeftIcon } from '@heroicons/react/24/outline';
import { useLocation, useNavigate, useParams } from 'react-router';
import { httpStatus } from 'src/api/apiFetch';
import { PageErrorBoundary } from 'src/core/components/PageErrorBoundary';
import { dateService } from 'src/core/services/dateService';
import { useTranslation } from 'src/i18n/useTranslation';
import { Avatar } from 'src/ui/avatar/Avatar';
import { Text } from 'src/ui/text/Text';
import { Shell } from '../../core/shell/Shell';
import { routesConfig } from '../../routing/routesConfig';
import { IconButton } from '../../ui/IconButton/IconButton';
import { usePostDetail } from '../hooks/usePostDetail';

const PostDetail = ({ id }: { id: string }) => {
  const { t } = useTranslation();
  const { data: post, isLoading, error } = usePostDetail(id);

  if (isLoading) {
    return (
      <div className="text-center py-8">
        <Text>{t('postDetail.loading')}</Text>
      </div>
    );
  }

  if (httpStatus(error) === 404) {
    return (
      <div role="alert" className="text-center py-8">
        <Text>{t('postDetail.notFound')}</Text>
      </div>
    );
  }

  if (!post) {
    return null;
  }

  return (
    <article className="flex gap-3 py-6">
      <Avatar src={post.avatar} alt={`${post.username}'s avatar`} size={48} />

      <div className="flex flex-col gap-2 flex-1 min-w-0">
        <Text weight="bold" as="div">
          {post.username}
        </Text>
        <Text as="p">{post.content}</Text>
        <Text size="sm" as="time" dateTime={post.timestamp}>
          {dateService.toDisplayFormat(post.timestamp)}
        </Text>
      </div>
    </article>
  );
};

export const PostDetailPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useTranslation();
  const { id } = useParams<{ id: string }>();

  const handleBack = () => {
    if (location.key === 'default') {
      void navigate(routesConfig.home);
    } else {
      void navigate(-1);
    }
  };

  return (
    <Shell>
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center gap-4 p-4 border-b border-gray-200">
          <IconButton
            variant="ghost"
            size="sm"
            onClick={handleBack}
            ariaLabel={t('postDetail.backButton')}
          >
            <ArrowLeftIcon className="w-5 h-5" />
          </IconButton>
          <h1 className="text-xl font-bold text-gray-900">
            {t('postDetail.title')}
          </h1>
        </div>

        <div className="p-4">
          <PageErrorBoundary message={t('postDetail.error')}>
            <PostDetail id={id!} />
          </PageErrorBoundary>
        </div>
      </div>
    </Shell>
  );
};

export default PostDetailPage;
