# Menu and Toast

## Menu (account menu with "Log out")

```tsx
import { Menu } from '@base-ui/react/menu';

<Menu.Root>
  <Menu.Trigger>{t('core.account.menu')}</Menu.Trigger>
  <Menu.Portal>
    <Menu.Positioner sideOffset={8}>
      <Menu.Popup className="rounded-xl bg-white py-1 shadow-lg">
        <Menu.Item onClick={logout} className="px-4 py-2 data-highlighted:bg-gray-100">
          {t('core.auth.logout')}
        </Menu.Item>
      </Menu.Popup>
    </Menu.Positioner>
  </Menu.Portal>
</Menu.Root>
```

Verified: the trigger is a `button`; items are `role="menuitem"`; `onClick` runs and the menu closes (item unmounted). `Menu.Positioner` handles placement, so the popup needs no `fixed`. `Menu.Item closeOnClick={false}` keeps it open (from `.d.ts`, not run).

Testing:

```tsx
await userEvent.click(page.getByRole('button', { name: enCore['core.account.menu'] }));
await userEvent.click(page.getByRole('menuitem', { name: enCore['core.auth.logout'] }));
```

## Toast

What may be a toast: [errors.md](../../../../docs/architecture/web/errors.md). The one provider and its viewport: `FailureToasts` in `web/src/core/components/FailureToasts.tsx`. Raising a toast from outside React: `showFailureToast` in `web/src/api/failureToasts.ts`.

`FailureToasts` shows only a title, from `data.messageKey`. It ignores `title` and `description` passed to `add`.

Verified with a viewport that has `Toast.Title` and `Toast.Description`: `add` renders both; `type` becomes `data-type`; `Toast.Close` removes it.

Facts for 1.0.0:
- `Provider` props: `timeout` (ms, default 5000, `0` = never), `limit` (default 3), `toastManager`.
- `add(options)` returns the id. Options: `title`, `description`, `type`, `timeout`, `priority` (`'low'` | `'high'`), `actionProps`, `onClose`, `onRemove`.
- `close(id)` **requires** the id in 1.0.0 (newer docs show it optional).
- `promise(promise, { loading, success, error })` and `update(id, options)` exist (from `.d.ts`, not run).
- Outside React there is no `useToastManager()`: create one manager with `Toast.createToastManager()` and pass it to `<Toast.Provider toastManager={…}>`.

Testing:
- Each toast is `role="dialog"` named by its title: `page.getByRole('dialog', { name: … })`.
- `Toast.Close` is `aria-hidden` until the viewport is expanded or the toast is focused (`ToastClose.js`), so `getByRole('button', { name })` doesn't find it. Use `toast.getByRole('button', { name, includeHidden: true })`.
- Render the provider with `timeout={0}` in specs that assert a toast, so it doesn't vanish mid-test.
