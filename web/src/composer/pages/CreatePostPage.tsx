import { RequireLogin } from '../../core/auth/components/RequireLogin';
import { Shell } from '../../core/shell/Shell';
import { CreatePostForm } from '../components/CreatePostForm';

export const CreatePostPage = () => {
  return (
    <Shell>
      <RequireLogin>
        <CreatePostForm />
      </RequireLogin>
    </Shell>
  );
};

export default CreatePostPage;
