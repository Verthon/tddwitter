import { endpoints } from '@tddwitter/contract/endpoints';
import { mockEndpoint } from 'src/integrations/mockEndpoint';
import { buildAccount } from './builders';

export const createAuthHandlers = () => [
  mockEndpoint(endpoints.me, ({ ok }) => ok(buildAccount())),

  mockEndpoint(endpoints.login, async ({ request, ok }) => {
    const { email } = await request.json();
    return ok(buildAccount({ email }));
  }),

  mockEndpoint(endpoints.register, async ({ request, ok }) => {
    const { username, email } = await request.json();
    return ok(buildAccount({ username, email }), 201);
  }),

  mockEndpoint(endpoints.logout, ({ noContent }) => noContent()),
];
