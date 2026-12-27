import type { Endpoint } from '@tddwitter/contract/http';
import { HttpResponse, http } from 'msw/http';

export const replyWithUnknownCode = (endpoint: Endpoint, text: string) =>
  http.all(endpoint.path, () =>
    HttpResponse.json(
      { error: { code: 'CODE_FROM_A_NEWER_API', en: text } },
      { status: 409 },
    ),
  );
