# Type flow log

Every breach of the type flow rules (`.agents/skills/type-flow/SKILL.md`, decision D-012) that was fixed, pointed out, or accepted as an exception. The log shows which rules agents break most and which breaches a tool could have caught, so the maintainer can decide where to add a tool or change a rule.

Append only. Newest entry at the bottom. One entry per breach.

## Entry format

```
### YYYY-MM-DD, path/to/file.ts:line, rule N
- Kind: fix | exception | baseline
- Before: `short code`
- After: `short code` (for an exception or baseline: what it would take)
- Caught by: tsc | oxlint | dependency-cruiser | code review | maintainer | agent self-check
- Tool could catch it: yes, <which> | no
- Reason: only for an exception or baseline: why it stays
```

Rule numbers 1 to 7 are the skill's rules. `slices` means "slices import each other only through `<slice>/public/`". A `baseline` entry is a known violation in `web/.dependency-cruiser-known-violations.json`; delete nothing here when it is fixed, add a `fix` entry instead.

## Entries

### 2026-12-17, web/src/ui/field/Field.tsx:4, rule 5
- Kind: fix
- Before: `props: Omit<BaseField.Root.Props, 'className'>` (5 uses in the file)
- After: `props: StrictOmit<BaseField.Root.Props, 'className'>`
- Caught by: agent self-check, while adding the oxlint rule
- Tool could catch it: yes, oxlint `typescript/no-restricted-types`

### 2026-12-17, web/src/ui/box/Box.tsx:20, rule 5
- Kind: fix
- Before: `Omit<ComponentPropsWithoutRef<T>, keyof BoxOwnProps<T> | 'className'>`
- After: `StrictOmit<ComponentPropsWithoutRef<T>, keyof BoxOwnProps<T> | 'className'>`
- Caught by: agent self-check, while adding the oxlint rule
- Tool could catch it: yes, oxlint `typescript/no-restricted-types`

### 2026-12-17, web/src/ui/heading/Heading.tsx:21, rule 5
- Kind: fix
- Before: `Omit<ComponentPropsWithoutRef<E>, keyof HeadingOwnProps<E> | 'className'>`
- After: `StrictOmit<ComponentPropsWithoutRef<E>, keyof HeadingOwnProps<E> | 'className'>`
- Caught by: agent self-check, while adding the oxlint rule
- Tool could catch it: yes, oxlint `typescript/no-restricted-types`

### 2026-12-17, web/src/ui/text/Text.tsx:40, rule 5
- Kind: fix
- Before: `Omit<ComponentPropsWithoutRef<E>, keyof TextOwnProps | 'className'>`
- After: `StrictOmit<ComponentPropsWithoutRef<E>, keyof TextOwnProps | 'className'>`
- Caught by: agent self-check, while adding the oxlint rule
- Tool could catch it: yes, oxlint `typescript/no-restricted-types`

### 2026-12-17, web/src/ui/floatingButton/FloatingButton.tsx:14, rule 5
- Kind: fix
- Before: `Omit<ComponentPropsWithoutRef<Component>, keyof FloatingButtonOwnProps<Component> | 'className'>`
- After: `StrictOmit<ComponentPropsWithoutRef<Component>, keyof FloatingButtonOwnProps<Component> | 'className'>`
- Caught by: agent self-check, while adding the oxlint rule
- Tool could catch it: yes, oxlint `typescript/no-restricted-types`

### 2026-12-17, web/src/timeline/timeline-list/TimelineItem.tsx:9, rule 3
- Kind: fix
- Before: `interface TimelineItemProps { id: string; avatar: string; username: string; content: string }`
- After: `type TimelineItemProps = Pick<TimelineItemModel, 'id' | 'avatar' | 'username' | 'content'>`
- Caught by: agent self-check
- Tool could catch it: no

### 2026-12-17, web/src/core/auth/useUser.ts:4, rule 2
- Kind: fix
- Before: `interface User { userName; profileDescription; avatarUrl? }` in `types.ts`, `useUser = (): UseUserReturn` mapping inside the hook
- After: `const toUser = (user: UserResponse) => ({ ... })`, `type User = ReturnType<typeof toUser>`, `select: toUser` (`queries/authQueries.ts:6`)
- Caught by: agent self-check
- Tool could catch it: no

### 2026-12-17, web/src/core/auth/useAuth.ts:19, rule 2
- Kind: fix
- Before: `interface UseAuthReturn { authorizationStatus: AuthorizationStatus; id?: number }`, `useAuth = (): UseAuthReturn`
- After: `useAuth = () => { ... return { authorizationStatus, id: data?.id } }` (`id` inferred from the contract `Account`)
- Caught by: agent self-check
- Tool could catch it: no

### 2026-12-17, web/src/timeline/Timeline.tsx:1, slices
- Kind: fix
- Before: `import { CreatePost } from '../composer/components/CreatePost'`
- After: file moved to `composer/public/CreatePost.tsx`, `import { CreatePost } from '../composer/public/CreatePost'`
- Caught by: dependency-cruiser
- Tool could catch it: yes, dependency-cruiser `slice-through-public`

### 2026-12-17, web/src/timeline/Timeline.tsx:2, slices
- Kind: baseline
- Before: `import { SignedIn } from '../core/auth/components/SignedIn'`
- After: `SignedIn` exposed from `core/auth/public/` (or `core` declared shared, not a slice)
- Caught by: dependency-cruiser
- Tool could catch it: yes, dependency-cruiser `slice-through-public`
- Reason: open question whether `core` is a slice or a shared kernel; the rule treats it as a slice until the maintainer decides

### 2026-12-17, web/src/timeline/Timeline.tsx:3, slices
- Kind: baseline
- Before: `import { ScrollToTopButton } from '../core/scroll/components/ScrollToTopButton'`
- After: exposed from `core/scroll/public/`, or `core` declared shared
- Caught by: dependency-cruiser
- Tool could catch it: yes, dependency-cruiser `slice-through-public`
- Reason: same `core` question

### 2026-12-17, web/src/timeline/Timeline.tsx:4, slices
- Kind: baseline
- Before: `import { Shell } from '../core/shell/Shell'`
- After: exposed from `core/shell/public/`, or `core` declared shared
- Caught by: dependency-cruiser
- Tool could catch it: yes, dependency-cruiser `slice-through-public`
- Reason: same `core` question

### 2026-12-17, web/src/timeline/pages/PostDetailPage.tsx:3, slices
- Kind: baseline
- Before: `import { dateService } from 'src/core/services/dateService'`
- After: exposed from `core/public/`, or `core` declared shared
- Caught by: dependency-cruiser
- Tool could catch it: yes, dependency-cruiser `slice-through-public`
- Reason: same `core` question

### 2026-12-17, web/src/timeline/pages/PostDetailPage.tsx:7, slices
- Kind: baseline
- Before: `import { Shell } from '../../core/shell/Shell'`
- After: exposed from `core/shell/public/`, or `core` declared shared
- Caught by: dependency-cruiser
- Tool could catch it: yes, dependency-cruiser `slice-through-public`
- Reason: same `core` question

### 2026-12-17, web/src/composer/pages/CreatePostPage.tsx:1, slices
- Kind: baseline
- Before: `import { Shell } from '../../core/shell/Shell'`
- After: exposed from `core/shell/public/`, or `core` declared shared
- Caught by: dependency-cruiser
- Tool could catch it: yes, dependency-cruiser `slice-through-public`
- Reason: same `core` question

### 2026-12-17, web/src/composer/mocks/composerHandlers.ts:2, slices
- Kind: baseline
- Before: `import { dateService } from 'src/core/services/dateService'`
- After: exposed from `core/public/`, or `core` declared shared
- Caught by: dependency-cruiser
- Tool could catch it: yes, dependency-cruiser `slice-through-public`
- Reason: same `core` question

### 2026-12-17, web/src/timeline/Timeline.browser.spec.tsx:1, slices
- Kind: baseline
- Before: `import enEngagement from 'src/engagement/i18n/en.json'`
- After: assert on the timeline's own text, or expose the strings from `engagement/public/`
- Caught by: dependency-cruiser
- Tool could catch it: yes, dependency-cruiser `slice-through-public`
- Reason: the test reads the like button label from the slice that owns it; changing the assertion was out of scope

### 2026-12-17, web/src/timeline/types.ts:1, rule 1
- Kind: exception
- Before: `export interface TimelineItem { id; avatar; username; content; timestamp }` and `TimelineResponse`, `PostDetailResponse`
- After: timeline schemas in `contract/`, then `z.infer` types and a `toTimelineItem` select mapper
- Caught by: agent self-check
- Tool could catch it: no
- Reason: `timeline` and `postDetail` are `mockFirst: true` and the api shape differs from the web shape; the timeline spec decides the schema

### 2026-12-17, web/src/composer/types.ts:5, rule 1
- Kind: exception
- Before: `export interface CreatePostResponse { id; content; timestamp; username; avatar }` and `CreatePostRequest`
- After: create post schemas in `contract/`
- Caught by: agent self-check
- Tool could catch it: no
- Reason: `createPost` is `mockFirst: true`; the api has no route yet

### 2026-12-17, web/src/engagement/types.ts:1, rule 1
- Kind: exception
- Before: `export interface LikeMetadata { isLiked: boolean; likeCount: number }`
- After: like schemas in `contract/`
- Caught by: agent self-check
- Tool could catch it: no
- Reason: `likeMetadata`, `like`, `unlike` are `mockFirst: true`; the api has no route yet

### 2026-12-17, web/src/core/auth/types.ts:7, rule 1
- Kind: exception
- Before: `export interface UserResponse { id: string; userName; profileDescription; avatarUrl? }`
- After: a `currentUser` schema in `contract/`
- Caught by: agent self-check
- Tool could catch it: no
- Reason: `currentUser` is `mockFirst: true`; the api has no route yet

### 2026-12-17, web/src/engagement/components/LikeButton.tsx:9, rule 3
- Kind: exception
- Before: `interface LikeButtonProps { postId: string }`
- After: unchanged
- Caught by: agent self-check
- Tool could catch it: no
- Reason: `postId` is the query key input passed in by the timeline, not a field of engagement's `LikeMetadata`, so there is no model to `Pick` it from

### 2026-12-17, web/.dependency-cruiser.cjs, slices
- Kind: fix
- Before: `core` treated as a slice; 7 baseline entries for slices importing `core/shell/Shell`, `core/auth/components/SignedIn`, `core/scroll/components/ScrollToTopButton`, `core/services/dateService`
- After: `core` added to `notSlice`, new rule `core-not-to-slices`; baseline down to 1 (`Timeline.browser.spec.tsx` → `engagement/i18n/en.json`)
- Caught by: maintainer
- Tool could catch it: yes, dependency-cruiser (now does)


### 2026-12-27, web/src/api/apiFetch.ts:17, rule 1
- Kind: exception
- Before: `errorBodySchema` from the contract, which accepts only the known codes
- After: `z.object({ error: z.object({ code: z.string() }) })` (hand-written in web)
- Caught by: agent self-check, while building docs/specs/web-errors.md
- Tool could catch it: no
- Reason: the spec requires a tolerant read where any string is a valid code, and the strict schema stays for the api (AC-ERRORS-08)

### 2026-12-31, web/src/core/auth/types.ts:7, rule 1
- Kind: fix
- Before: `export interface UserResponse { id: string; userName: string; ... }` with `buildUser` for the `currentUser` mock
- After: removed with the endpoint; the account is `Account` from the contract
- Caught by: code review, `docs/specs/signed-in.md`
- Tool could catch it: no
