# Checks for the review findings of PR #21

Created: 2027-01-01
Status: in progress, resume with "Next"

## Goal

CodeRabbit found four valid problems in PR #21 that lint, types and 259 web tests missed, and nobody had requested the review. Each of these mistakes becomes impossible or fails `pnpm check`.

**Done when:** every step below is ticked or rejected with a reason, and the rules are in their home (`docs/architecture/`, `docs/decision-log.md`). Then delete this file.

## Behaviour, "ok" from the maintainer on 2027-01-01

The "ok" came with a condition: backed by our knowledge or by the state of the art. See "Backing".

- Step 1: a person who is offline and logs in, registers, publishes, likes or unlikes sees an error at once. Today the action waits without a message and runs by itself after reconnecting.
- Step 4: a person who logs in, registers or logs out and opens another page before the answer arrives stays on that page. Today they are moved to the home page or to login.

## Backing

| Step | Backed by | Limits |
|---|---|---|
| 1 | [Nielsen, heuristic 1](https://www.nngroup.com/articles/ten-usability-heuristics/): keep users informed about what is going on. Advisors card `state-management/offline-work-is-a-fact-accept-it` (accepted): a request the server may refuse must not look confirmed offline | The app is not offline-first (maintainer, 2027-01-01), so queueing unsent work, which [web.dev](https://web.dev/articles/offline-ux-design-guidelines) prefers, is out of scope. Reconsider `always` if that changes. The TanStack docs describe `always` mainly for work that needs no network, so this is our choice, not their advice |
| 3 | [MDN, inert](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/inert), [WCAG 2.4.7](https://www.w3.org/WAI/WCAG22/Understanding/focus-visible.html): keyboard focus must be visible | The guard is our own. Its evidence is the trial below |
| 4 | [TkDodo, maintainer of TanStack Query](https://tkdodo.eu/blog/mastering-mutations-in-react-query): put redirects in the `mutate` callbacks, which on purpose do not run when the user has left. Same in the [docs](https://tanstack.com/query/v5/docs/framework/react/guides/mutations) | The lint rule is our own |
| 2, 6 | Our own process, no outside source | |
| 5 | Nothing strong. Advisors card `type-safety/brands-need-an-actual-issue` (admitted, not reviewed): first ask whether a brand solves an actual issue | See step 5 |

## Next

One branch and PR per step. `pnpm check` is green after each.

1. [x] **Offline mutations.**
   - `web/src/api/queryClient.ts`: add `mutations: { networkMode: 'always' }` to `defaultOptions`. Remove the line from `web/src/core/auth/queries/logoutMutation.ts`.
   - `web/src/test/testProvider.tsx`: copy all default options, then override `queries.retry`. Today it copies only `queries`.
   - `web/scripts/lint/blocks-plugin.mjs`: add `no-local-network-mode` with `propertyRule(['networkMode'], ...)`. Enable it like `blocks/no-local-retry`, off in `src/api/**`.
   - `web/src/core/auth/hooks/useRequireLogin.ts`: wait for `/me` only when `onlineManager.isOnline()`. Without this, a like pressed offline while `/me` is unknown still does nothing: the default covers mutations, and this waits for a paused query.
   - Do not change `networkMode` for queries: `always` also turns `refetchOnReconnect` off.
   - Done when: lint fails on `mutationOptions({ mutationFn, networkMode: 'online' })`, and tests with `onlineManager.setOnline(false)` show an error for login, for a like, and for a like while `/me` is unknown. No offline test per mutation.
2. [x] **Review request.**
   - Root scripts `pr:open` (`gh pr create "$@"`, then `gh pr comment --body '@coderabbitai review'`) and `pr:review` (the comment only, for later pushes).
   - `.claude/hooks/block-hook-bypass.sh`: block a bare `gh pr create` and name the script. Update `AGENTS.md`, which tells agents to use `gh pr create`, and step 7 of [coderabbit-leftovers.md](coderabbit-leftovers.md).
   - Keep the `gh` login of the maintainer. Other projects report that CodeRabbit ignores the comment from `github-actions[bot]`; its docs do not say.
   - Do not block a merge on a missing review: it is advisory, CodeRabbit's check said `skipped` on the reviewed PR #21, and a rate-limited review gives a passing check.
   - Done when: a hook test blocks `gh pr create --fill` and allows `pnpm pr:open --fill`, and the PR of this step was opened with the script and got a review.
3. [x] **Focus guard for every browser test.**
   - Add the code under "Focus guard" as `web/src/test/focusGuard.ts`. Call it first in `afterEach` of `web/src/test/setup.browser.ts`, and throw when the list is not empty. The cleanup that follows must still run when it throws.
   - Done when: removing `inert` from `web/src/core/shell/shell-nav/ShellNav.tsx` fails tests, the current code passes in Chromium and WebKit, and `web/src/test/failures.browser.spec.ts` has an `it.fails` case for it.
4. [x] **Late redirects.** One case is open, see 4a.
   - In `useLogin`, `useRegister` and `useLogout`, move the redirect from the `useMutation` options to the `mutate` call: `login: (body) => mutate(body, { onSuccess: () => void navigate('/') })`. Cache work stays in the options.
   - `useLogout`: do not await `resetQueries`. Awaiting it removes the button first, and the redirect is lost. AC-SIGNEDIN-02 fails if that happens.
   - `useRequireLogin` keeps its mounted flag: it is not a mutation, and the flag works the same way as the `mutate` callbacks.
   - Add the lint rule under "Late navigate rule" to `web/scripts/lint/house-plugin.mjs`, with tests. Switch it off for `useRequireLogin.ts` in `web/.oxlintrc.json`, because disable comments are not allowed.
   - Done when: a test per hook holds the answer, leaves the page, releases it and stays on the new page; the normal redirects still work; lint fails on `navigate` after an `await` and passes on `onClick={() => void navigate('/signup')}`.
   - 4a. [ ] **Decision of the maintainer: log out, then open the publish page before the answer.** Run in Chromium and WebKit on 2027-01-01: the publish form stays open for the signed-out person, with their text. When they press "Post", the request is sent, and if the api answers 401 they see "Something went wrong. Please try again". Before step 4 the late redirect took them to login. `RequireLogin` stays open once opened. Options:
     - Send them to login as soon as the logout is accepted. This fits FR-26, and the text is lost.
     - Keep the form and send them to login when they press "Post". This also fits FR-26, and the text is lost later.
     - Keep the form and the text, and say that they are logged out, with a link to login.
     - Leave it as it is.
5. [ ] **Locked tests are formatted, builders stay a written rule.**
   - `scripts/check-locks.mjs --update` refuses a file that fails `oxfmt --check`. Pre-commit already runs lint and types.
   - Proposal: reject the type that only builders can produce. `mockEndpoint` already checks every reply against the contract, so a hand-written account costs duplication, not a wrong test. The type needs changes in 18 places, 12 of them in locked tests. Reconsider if a hand-written fixture hides a real bug.
   - Done when: `pnpm spec:lock` fails on an unformatted test.
6. [ ] **Spec template.** Add to `docs/specs/README.md`: "For each command: the user is offline, the answer arrives late, the user has left. What do they see?" No tool can choose that answer.

## Tried on 2027-01-01

In throwaway copies of commit 857d16e3, since deleted:

| Tried | Result |
|---|---|
| Login and like offline, current code | Both hang without a message. With the new default both show an error |
| Like offline while `/me` is unknown, with the new default | Still hangs. The `isOnline()` check fixes it |
| Leaving during login and logout, current code | Both redirect the user. `useRegister` has the same code, not tested |
| Redirect in the `mutate` call for the three hooks | Passes, also in the full suite. For logout it broke once `resetQueries` was awaited |
| Own helper that compares the page instead | Also passes, but it is more code than the library's own pattern |
| Focus guard | 259 tests pass in both browsers. Fails without `inert` |
| Simpler guard: focus, then check the viewport | 17 false failures: WebKit scrolls later, and Base UI has its own focus-guard elements |
| axe-core 4.11 on the drawer | Same result with and without `inert`, so it does not help here |
| Late navigate rule | Flags the four hooks and no other `navigate` in `web/src` |
| Branded type | 18 type errors in existing code |

Not run: the `no-local-network-mode` rule, the scripts and hook of step 2, the format check in step 5. Offline was simulated with `onlineManager`. The code below ran, but not through this repo's lint and format.

## Not worth building

Lint for off-screen classes (guesses from class names), a lint rule for fixtures (our plugins see no types), axe for the closed drawer, and generated tests for every in-between state.

## Focus guard

```ts
const candidates =
  'a[href],button,input,select,textarea,summary,[tabindex],[contenteditable]';

const ancestors = (element: Element): Element[] =>
  element.parentElement
    ? [element.parentElement, ...ancestors(element.parentElement)]
    : [];

const canBeSeen = (element: HTMLElement): boolean => {
  if (
    !element.checkVisibility({ opacityProperty: true, visibilityProperty: true })
  ) {
    return false;
  }
  const styles = [element, ...ancestors(element)]
    .filter((e) => e !== document.body && e !== document.documentElement)
    .map((e) => getComputedStyle(e));
  if (styles.some((s) => /auto|scroll/.test(s.overflowX + s.overflowY))) {
    return true;
  }
  const box = element.getBoundingClientRect();
  if (styles.some((s) => s.position === 'fixed')) {
    return (
      box.right > 0 && box.bottom > 0 &&
      box.left < window.innerWidth && box.top < window.innerHeight
    );
  }
  return (
    box.right + window.scrollX > 0 && box.bottom + window.scrollY > 0 &&
    box.left + window.scrollX < document.documentElement.scrollWidth
  );
};

export const unreachableFocusables = async (): Promise<string[]> => {
  await Promise.allSettled(
    document
      .getAnimations()
      .filter((a) => a.effect?.getComputedTiming().endTime !== Infinity)
      .map((a) => a.finished),
  );
  return [...document.querySelectorAll<HTMLElement>(candidates)]
    .filter((e) => e.tabIndex >= 0 && !e.matches('[data-base-ui-focus-guard]'))
    .filter((e) => {
      e.focus({ preventScroll: true });
      return document.activeElement === e && !canBeSeen(e);
    })
    .map((e) => `${e.tagName} "${(e.textContent || e.ariaLabel || '').trim()}"`);
};
```

It misses UI that no test renders, content inside scroll containers, and elements covered by others.

## Late navigate rule

```js
const functions = new Set(['ArrowFunctionExpression', 'FunctionExpression', 'FunctionDeclaration']);
const lateCalls = ['useMutation', 'then', 'finally', 'setTimeout'];

const create = (context) => {
  const names = new Set();
  const awaited = new Set();
  return {
    VariableDeclarator(node) {
      if (node.init?.callee?.name === 'useNavigate' && node.id.type === 'Identifier') names.add(node.id.name);
    },
    AwaitExpression(node) {
      let parent = node.parent;
      while (parent && !functions.has(parent.type)) parent = parent.parent;
      if (parent) awaited.add(parent);
    },
    CallExpression(node) {
      if (!names.has(node.callee?.name)) return;
      for (let parent = node.parent; parent; parent = parent.parent) {
        const callee = parent.type === 'CallExpression' ? (parent.callee?.name ?? parent.callee?.property?.name) : undefined;
        if (awaited.has(parent) || lateCalls.includes(callee)) {
          context.report({ node, message: 'The user may have left. Redirect in the mutate call.' });
          return;
        }
      }
    },
  };
};
```

It misses a `navigate` that is passed to another function.
