import { useTranslation } from 'src/i18n/useTranslation';
import { CreatePost } from '../composer/public/CreatePost';
import { SignedIn } from '../core/auth/components/SignedIn';
import { PageErrorBoundary } from '../core/components/PageErrorBoundary';
import { ScrollToTopButton } from '../core/scroll/components/ScrollToTopButton';
import { Shell } from '../core/shell/Shell';
import { FloatingActionsContainer } from '../ui/floatingActionsContainer/FloatingActionsContainer';
import { TimelineList } from './timeline-list/TimeLineList';

const Timeline = () => {
  const { t } = useTranslation();

  return (
    <>
      <Shell>
        <PageErrorBoundary message={t('timeline.error')}>
          <TimelineList />
        </PageErrorBoundary>
      </Shell>
      <FloatingActionsContainer>
        <FloatingActionsContainer.Action position="bottom-left">
          <ScrollToTopButton />
        </FloatingActionsContainer.Action>
        <FloatingActionsContainer.Action position="bottom-right">
          <SignedIn>
            <CreatePost />
          </SignedIn>
        </FloatingActionsContainer.Action>
      </FloatingActionsContainer>
    </>
  );
};

export default Timeline;
