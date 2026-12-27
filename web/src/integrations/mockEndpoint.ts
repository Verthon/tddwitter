import {
  type ErrorBody,
  type ErrorCode,
  errorBodySchema,
} from '@tddwitter/contract/auth';
import { contractIssues } from '@tddwitter/contract/exact';
import type { Endpoint, PathParams } from '@tddwitter/contract/http';
import type { DefaultBodyType, JsonBodyType } from 'msw';
import {
  type HttpHandler,
  HttpResponse,
  type StrictRequest,
  http,
} from 'msw/http';
import type * as z from 'zod/mini';

declare const mockReplyBrand: unique symbol;

export type MockReply = Response & { readonly [mockReplyBrand]: true };

export type MockResponseBody<E extends Endpoint> = E extends {
  response: infer Schema extends z.ZodMiniType;
}
  ? z.input<Schema>
  : JsonBodyType;

export type MockRequestBody<E extends Endpoint> = E extends {
  request: infer Schema extends z.ZodMiniType;
}
  ? z.input<Schema>
  : DefaultBodyType;

export type MockParams<E extends Endpoint> = Record<
  PathParams<E['path']>,
  string
>;

export type MockResolverInfo<E extends Endpoint> = {
  request: StrictRequest<MockRequestBody<E>>;
  params: MockParams<E>;
  ok: (body: MockResponseBody<E>, status?: number) => MockReply;
  error: (status: number, code: ErrorCode, message: string) => MockReply;
  noContent: () => MockReply;
  networkError: () => MockReply;
};

export type MockResolver<E extends Endpoint> = (
  info: MockResolverInfo<E>,
) => MockReply | Promise<MockReply>;

export const contractViolations: Error[] = [];

const assertContract = (
  schema: z.ZodMiniType,
  body: unknown,
  label: string,
): void => {
  const issues = contractIssues(schema, body);
  if (issues.length === 0) {
    return;
  }
  const violation = new Error(
    `Mock for ${label} breaks the api contract:\n${issues.join('\n')}`,
  );
  contractViolations.push(violation);
  throw violation;
};

const reply = (response: Response): MockReply => response as MockReply;

const methods = {
  GET: http.get,
  POST: http.post,
  PUT: http.put,
  PATCH: http.patch,
  DELETE: http.delete,
} as const;

export const mockEndpoint = <E extends Endpoint>(
  endpoint: E,
  resolver: MockResolver<E>,
): HttpHandler => {
  const label = `${endpoint.method} ${endpoint.path}`;

  const ok = (body: MockResponseBody<E>, status = 200): MockReply => {
    if (endpoint.response) {
      assertContract(endpoint.response, body, label);
    }
    return reply(HttpResponse.json(body, { status }));
  };

  const error = (
    status: number,
    code: ErrorCode,
    message: string,
  ): MockReply => {
    const body: ErrorBody = { error: { code, en: message } };
    assertContract(errorBodySchema, body, label);
    return reply(HttpResponse.json(body, { status }));
  };

  const noContent = (): MockReply =>
    reply(new HttpResponse(null, { status: 204 }));

  const networkError = (): MockReply => reply(HttpResponse.error());

  return methods[endpoint.method]<
    MockParams<E>,
    MockRequestBody<E>,
    DefaultBodyType
  >(endpoint.path, ({ request, params }) =>
    resolver({ request, params, ok, error, noContent, networkError }),
  );
};

export const avatarImageHandler = http.get(
  'https://api.dicebear.com/*',
  () =>
    new HttpResponse(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"/>',
      { headers: { 'Content-Type': 'image/svg+xml' } },
    ),
);
