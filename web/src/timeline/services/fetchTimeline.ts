import { endpoints } from '@tddwitter/contract/endpoints';
import { apiFetch } from 'src/api/apiFetch';

export const fetchTimeline = async (cursor: string | null) =>
  endpoints.timeline.response.parse(
    await apiFetch(endpoints.timeline.path, {
      method: endpoints.timeline.method,
      query: cursor === null ? {} : { cursor },
    }),
  );
