# MSW per-test overrides (msw 3.0.11, browser worker)

Every handler goes through `mockEndpoint(endpoint, resolver)` from `src/integrations/mockEndpoint.ts`. Lint bans `http` and `HttpResponse` from `msw` and `msw/http` everywhere else. Method and path come from the endpoint in `@tddwitter/contract/endpoints`, so a handler cannot drift from the service. The resolver gets `request`, typed `params`, and the helpers `ok(body, status?)`, `error(status, message)`, `noContent()`, `networkError()`.

`ok` bodies are typed from the endpoint's `response` schema and parsed through it at runtime. A body that breaks the contract (also an `as any` one) makes the test fail in `afterEach`. Endpoints marked `mockFirst` have no schema yet: annotate the fixture with the slice's web type.

Fixtures come from Test Data Builders. Builders for api types (`buildPost`, `buildTimelinePage`, `buildLikeMetadata`) are in `src/integrations/mocks/build<Type>.ts`; `pnpm gen` creates a missing one. Auth builders (`buildAccount`, `buildUser`) are in `src/core/auth/mocks/builders.ts`. Override only the fields the test is about. No JSON files in `mocks/` (`pnpm check:mocks` fails).

The worker comes from `src/integrations/mockServer.ts`. `setup.browser.ts` resets runtime handlers after each test, so put `worker.use` at the top of a test, before you render.

```tsx
import { endpoints } from '@tddwitter/contract/endpoints';
import { delay } from 'msw/utils/delay';
import { mockEndpoint } from 'src/integrations/mockEndpoint';
import { worker } from 'src/integrations/mockServer';
import { buildLikeMetadata } from 'src/integrations/mocks/buildLikeMetadata';
import { buildPost } from 'src/integrations/mocks/buildPost';
import { buildTimelinePage } from 'src/integrations/mocks/buildTimelinePage';
import { untilTestEnds } from 'src/test/heldResponses';
import enTimeline from 'src/timeline/i18n/en.json';
```

## Success with custom data (query and mutation)

```tsx
worker.use(
  mockEndpoint(endpoints.likeMetadata, ({ ok }) => ok(buildLikeMetadata({ isLiked: true, likeCount: 4 }))),
  mockEndpoint(endpoints.unlike, ({ ok }) => ok(buildLikeMetadata({ isLiked: false, likeCount: 3 }))),
);
await renderWithProviders(<LikeButton postId="p1" />);
const unlike = page.getByRole('button', { name: /unlike/i });
await expect.element(unlike).toBeVisible();
await userEvent.click(unlike);
await expect.element(page.getByRole('button', { name: /^like/i })).toBeVisible();
```

## HTTP error (4xx/5xx)

```tsx
worker.use(mockEndpoint(endpoints.timeline, ({ error }) => error(500, 'boom')));
await renderWithProviders(<TimelineList />);
await expect.element(page.getByRole('alert')).toBeVisible();
await expect.element(page.getByRole('button', { name: enTimeline['timeline.tryAgain'] })).toBeVisible();
```

## Network failure

`networkError()` makes `fetch` reject. The error message differs between chromium and webkit, so assert the UI state, not the message.

```tsx
worker.use(mockEndpoint(endpoints.timeline, ({ networkError }) => networkError()));
await renderWithProviders(<TimelineList />);
await expect.element(page.getByRole('alert')).toBeVisible();
```

## Empty

```tsx
const empty = buildTimelinePage();
worker.use(mockEndpoint(endpoints.timeline, ({ ok }) => ok(empty)));
await renderWithProviders(<TimelineList />);
await expect.element(page.getByText(enTimeline['timeline.noPosts'])).toBeVisible();
```

## Loading state forever

Hold the reply with `untilTestEnds()`; `afterEach` releases it. Never use `delay('infinite')`: `worker.stop()` waits for the pending request, so the file fails with a 30 s hook timeout.

```tsx
worker.use(
  mockEndpoint(endpoints.timeline, async ({ ok }) => {
    await untilTestEnds();
    return ok(buildTimelinePage());
  }),
);
await renderWithProviders(<TimelineList />);
await expect.element(page.getByRole('status')).toHaveTextContent(enTimeline['timeline.loading']);
```

## Loading, then data

```tsx
const page1 = buildTimelinePage({ items: [buildPost({ username: 'slowpoke' })] });
worker.use(
  mockEndpoint(endpoints.timeline, async ({ ok }) => {
    await delay(200);
    return ok(page1);
  }),
);
await renderWithProviders(<TimelineList />);
await expect.element(page.getByText(enTimeline['timeline.loading'])).toBeVisible();
await expect.element(page.getByText('slowpoke')).toBeVisible();
await expect.element(page.getByText(enTimeline['timeline.loading'])).not.toBeInTheDocument();
```

## Capture the request body and call count

`request.json()` is typed from the endpoint's `request` schema.

```tsx
let body: unknown;
worker.use(
  mockEndpoint(endpoints.login, async ({ request, ok }) => {
    body = await request.json();
    return ok(buildAccount());
  }),
);
await renderWithProviders(<LoginPage />, { route: '/login' });
await expect.element(page.getByTestId('location')).toHaveTextContent('/');
expect(body).toEqual({ email: 'user@example.test', password: 'password123' });
```

```tsx
let calls = 0;
worker.use(
  mockEndpoint(endpoints.timeline, ({ ok }) => {
    calls += 1;
    return ok(empty);
  }),
);
await renderWithProviders(<TimelineList />);
await expect.poll(() => calls).toBe(1);
```

## Mutation failure keeps the user on the page

```tsx
worker.use(mockEndpoint(endpoints.login, ({ error }) => error(401, 'Invalid email or password')));
await renderWithProviders(<LoginPage />, { route: '/login' });
await expect.element(page.getByRole('button', { name: enCore['core.auth.login.submitButton'] })).toBeEnabled();
await expect.element(page.getByTestId('location')).not.toBeInTheDocument();
```

## Notes

- `login.acceptance.browser.spec.tsx` is locked and still uses `http` directly; it is exempt from the lint ban. Don't copy its style.
- Unhandled requests fail tests: `setup.browser.ts` records each one in `onUnhandledFrame` and throws in `afterEach`. `defaults.error()` alone is not enough: it only logs `[MSW] Error`, and the request still gets a response (a 404 from the test server on msw 3.0.11) that a test can pass on. In `dev:mock` they only warn. Don't depend on real network calls.
- `{ once: true }` is order-sensitive here: a preceding `delay('infinite')` test made it fail. Don't use it unless the test needs a different response for the second call.
- Query-level `retry` overrides the test client's `retry: false`. Error tests for `useInfiniteTimeline` take about 7 s because it retries 3 times with backoff.
