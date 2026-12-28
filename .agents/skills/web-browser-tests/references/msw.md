# MSW per-test overrides (msw 3.0.11, browser worker)

Every handler goes through `mockEndpoint(endpoint, resolver)` from `src/integrations/mockEndpoint.ts`. Lint bans `http` and `HttpResponse` from `msw` and `msw/http` everywhere else. Method and path come from the endpoint in `@tddwitter/contract/endpoints`, so a handler cannot drift from the service. The resolver gets `request`, typed `params`, and the helpers `ok(body, status?)`, `error(status, code, message)`, `noContent()`, `networkError()`.

`ok` bodies are typed from the endpoint's `response` schema and parsed through it at runtime. A body that breaks the contract (also an `as any` one) makes the test fail in `afterEach`. An endpoint without a `response` schema, such as `currentUser`, accepts any JSON: annotate the fixture with the slice's web type.

Fixtures come from Test Data Builders. Builders for api types (`buildPost`, `buildTimelinePage`, `buildLikeMetadata`) are in `src/integrations/mocks/build<Type>.ts`; `pnpm gen` creates a missing one. Auth builders (`buildAccount`, `buildUser`) are in `src/core/auth/mocks/builders.ts`. Override only the fields the test is about. No JSON files in `mocks/` (`pnpm --filter web check:mocks` fails).

The worker comes from `src/integrations/mockServer.ts`. `setup.browser.ts` resets runtime handlers after each test, so put `worker.use` at the top of a test, before you render.

The AC-WEBERRORS tests named below are in `web/src/routing/__tests__/web-errors.acceptance.browser.spec.tsx`. It is locked: read it, don't edit it.

## Success with custom data

- Query: `openLoadedPostThenRefreshWith` in `web/src/routing/postRefresh.browser.spec.tsx`.
- Mutation, with an answer that depends on the attempt: AC-WEBERRORS-09.

## HTTP error (4xx/5xx)

Render the page, not the list: a query without data throws to the `PageErrorBoundary` of its page. See "offers another try when the timeline answers 404" in `web/src/timeline/Timeline.browser.spec.tsx`.

## Network failure

`networkError()` makes `fetch` reject. The error message differs between chromium and webkit, so assert the UI state, not the message. See "AC-WEBERRORS-10: a timeline without a connection says so and loads on the next try".

## Empty

```tsx
import { endpoints } from '@tddwitter/contract/endpoints';
import { mockEndpoint } from 'src/integrations/mockEndpoint';
import { buildTimelinePage } from 'src/integrations/mocks/buildTimelinePage';
import { worker } from 'src/integrations/mockServer';
import enTimeline from 'src/timeline/i18n/en.json';

worker.use(mockEndpoint(endpoints.timeline, ({ ok }) => ok(buildTimelinePage())));
await renderWithProviders(<TimelineList />);
await expect.element(page.getByText(enTimeline['timeline.noPosts'])).toBeVisible();
```

## Loading state forever

Hold the reply with `untilTestEnds()`; `afterEach` releases it. Never use `delay('infinite')`: `worker.stop()` waits for the pending request, so the file fails with a 30 s hook timeout.

```tsx
import { untilTestEnds } from 'src/test/heldResponses';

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
import { delay } from 'msw/utils/delay';
import { buildPost } from 'src/integrations/mocks/buildPost';

const avatar = 'https://api.dicebear.com/7.x/avataaars/svg?seed=test-user';
const page1 = buildTimelinePage({ items: [buildPost({ username: 'slowpoke', avatar })] });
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

- Body: "AC-WEBERRORS-03: pressing the button again after a failure registers with the same data".
- Call count: `olderRequests` in "does not ask for failed older posts again when the reader returns to the end" in `web/src/timeline/Timeline.browser.spec.tsx`.

## Mutation failure keeps the user on the page

See "AC-WEBERRORS-02: a failure of the api shows the general text, and nothing typed is lost".

## Notes

- `web/src/core/auth/__tests__/login.acceptance.browser.spec.tsx` is locked and still uses `http` directly; it is exempt from the lint ban. Don't copy its style.
- Unhandled requests fail tests: `setup.browser.ts` records each one in `onUnhandledFrame` and throws in `afterEach`. `defaults.error()` alone is not enough: it only logs `[MSW] Error`, and the request still gets a response (a 404 from the test server on msw 3.0.11) that a test can pass on. In `dev:mock` they only warn. Don't depend on real network calls.
- `{ once: true }` is order-sensitive here: a preceding `delay('infinite')` test made it fail. Don't use it unless the test needs a different response for the second call.
