import { endpoints } from '@tddwitter/contract/endpoints';
import { endpointPath } from '@tddwitter/contract/http';
import { apiFetch } from 'src/api/apiFetch';

export const fetchPostDetail = async (id: string) =>
  endpoints.postDetail.response.parse(
    await apiFetch(endpointPath(endpoints.postDetail.path, { id }), {
      method: endpoints.postDetail.method,
    }),
  );
