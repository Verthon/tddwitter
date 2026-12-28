# Router and React Query

## How `renderWithProviders` routes

It mounts the UI on one `<Route>` inside a `MemoryRouter`; every other path renders the location probe. See `web/src/test/renderWithProviders.tsx`.

`window.location` never changes under `MemoryRouter`. Navigation is only observable inside the router, through the probe.

## Route params

```tsx
await renderWithProviders(<PostDetailPage />, { route: '/post/1', path: '/post/:id' });
await expect.element(page.getByText('test-user-1')).toBeVisible();
```

## Assert navigation

After navigating away from `path`, the page unmounts and the probe shows the pathname. `toHaveTextContent` with a string is an exact match, so `'/'` does not pass on `/post/1`. See "redirects to homepage after successful registration" in `web/src/core/auth/pages/RegisterPage.browser.spec.tsx`.

Mount the UI on its real route (`{ route: '/create-post' }`, `{ route: '/signup' }`). With the default `route: '/'`, a redirect to `/` lands on the UI's own route and the probe never appears.

To assert that no navigation happened: `await expect.element(page.getByTestId('location')).not.toBeInTheDocument();`

## Real route config (lazy pages, `Suspense`)

Mount `AppRoutes` on a splat path so the app's own `<Routes>` resolves the URL: `openApp` in `web/src/routing/__tests__/web-errors.acceptance.browser.spec.tsx` (locked: read it, don't edit it).

Use this for cross-page flows. For a single page, render the page itself; it's faster and fails closer to the cause.

## React Query

- The helper creates a new `QueryClient` per render with the app's own query defaults and `retry: false` (`web/src/test/testProvider.tsx`). Never create a module-level client in a spec.
- Defaults are only fallbacks. Options set in `queryOptions`/hooks (`retry`, `staleTime`) win. Override the network (MSW) rather than the client.

## Auth state from `/me`

`SignedIn`/`SignedOut` read `useAuth` (`meQuery()`). While the query is pending, `SignedOut` shows its children and `SignedIn` hides them. A "signed-out" assertion made right after render therefore passes before `/me` has answered, even if the app calls a different URL. Gate on the request first: count the `/me` requests in the handler, as in "shows no small message to a signed-out visitor" in `web/src/timeline/Timeline.browser.spec.tsx`.

Verified: with the answer of `/me` held, the sidebar's Log in link is visible.

## Errored queries refetch on remount

A query in `error` state refetches when a new observer mounts (`retryOnMount`, default `true`), even with `staleTime: 5 min`. The test client's `retry: false` doesn't stop this. Consequence: after a login that navigates to another page, the new page's `SignedIn` refetches the 401'd `/me` on its own, so a test that only checks the next page stays green without `invalidateQueries`. To prove an invalidation, assert on an observer that stays mounted across the mutation, or count requests without a remount.

Verified: unmounting and remounting a `useQuery(meQuery())` observer after a 401 sends a second `/me` request (chromium + webkit).
