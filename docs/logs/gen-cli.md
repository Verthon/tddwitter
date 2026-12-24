# Generator CLI log

Material for a blog post on building `pnpm gen`, a code generator whose main users are coding agents. Each entry records one challenge: what happened, the evidence, what changed, and the lesson. Append only, newest at the bottom.

## What the CLI solves

The CLI exists so that an agent cannot ship five failures, and each of them has already happened in this repo (full list and measures: `docs/tasks/building-blocks-generator.md`, "What the CLI must prevent"):

1. Drift: the same block written several ways.
2. A correctness rule forgotten.
3. Web and api disagree on a shape.
4. The agent goes around the rule.
5. Review is the only gate.

Saving typing is not a goal. One correct way per block is the goal, and `pnpm check` fails any other way. The generator only makes the correct way the cheapest way to pass that check.

## Entry format

```
### YYYY-MM-DD, short title
- Challenge: what went wrong or was unclear
- Evidence: trial result, test, number, source
- Change: what we did
- Lesson: one line, reusable outside this repo
```

## Entries

### 2026-12-16, five ways to do one thing
- Challenge: agents wrote each block their own way, in sessions that never saw each other's code.
- Evidence: inventory: 2 service styles, 3 retry styles, 2 query-key styles, 3 staleTime values, 5 error displays.
- Change: picked one way per block (decisions 1-9), then built the reference slice (engagement) by hand.
- Lesson: count the ways per block before writing a generator; the count is the baseline the tool must beat.

### 2026-12-17, the first generator edited hand-written files
- Challenge: the query block inserted code into existing files through an AST parser (`oxc-parser`). Reruns and removal were fragile, and nobody could tell generated code from hand code.
- Evidence: snapshot tests broke on unrelated hand edits; no way to detect drift.
- Change: rebuilt on Generation Gap: generated code goes only into `*.gen.ts` files with a DO NOT EDIT header, hand code lives beside them, and `web/gen.json` records every block so `pnpm gen sync` rebuilds all of it.
- Lesson: a generator that edits human files cannot also prove nothing drifted. Own whole files.

### 2026-12-18, blind trial 1: the strong model bypassed the tool
- Challenge: in a task where no block fitted (create post must refresh the timeline), Sonnet hand-wrote `invalidateQueries` plus a guessed `public/` file. Haiku stopped as asked.
- Evidence: 2 tasks x 2 models; Sonnet bypassed in 1 of 2.
- Change: two refusal kinds with distinct exit codes. `fix:` (exit 1) means wrong input and comes with "did you mean". `stop:` (exit 2) means no block fits and prints "Tell the maintainer: ..." on stderr. A lint plugin fails hand-written `queryOptions`, `mutationOptions`, `apiFetch`, `invalidateQueries` and `setQueryData` outside `.gen.ts` files.
- Lesson: a rule the agent can judge "does not apply here" will be judged so. Make the bypass fail a check.

### 2026-12-18, blind trial 2: 6 of 6 after the rebuild
- Challenge: would agents find and use the tool without being told its name?
- Evidence: 3 tasks x 2 models (Haiku, Sonnet) in clean scratch copies, prompts never named the generator. All six correct: bookmarks generated; create post stopped on `stop: ... already has a hand-written useCreatePost` with no files changed; refetch after like rerun with `--invalidates engagement`. `pnpm check` green in all six copies.
- Change: none needed; kept the AGENTS.md line in "do X" form.
- Lesson: the discoverability path that worked is one AGENTS.md line plus a catalog printed by the tool itself, not a separate doc.

### 2026-12-18, research: is the goal real?
- Challenge: is "agents drift and skip rules" a real effect or our anecdote?
- Evidence (ai-guru R73, preprints not verified by us): about 52% compliance with checkable rules in real AGENTS.md files; a rule in a separate doc opened in 3.5% of runs; Sonnet 4.5 works around an infeasible task in 53% of runs, 20% when told to say so; agent PRs 1.87x more redundant. No study measures a generator directly.
- Change: rewrote the AGENTS.md line as an instruction ("run `pnpm gen` before ..."), not a description.
- Lesson: the best-supported fix is a failing check plus one direct instruction. The generator is the cheap path to passing the check, not the enforcement itself.

### 2026-12-18, a paged list block with no options
- Challenge: create post could not refresh the timeline, because the timeline was a hand-written paged list and the generator only reads generated slices. Options: a paged list block, or a permanent exception.
- Evidence: in Bluesky's API 39 of 83 read endpoints are cursor lists with the same shape. Kubb and Orval collect most of their infinite-query bugs in cursor configuration flags. The hand timeline had per-hook retry, raw `fetch`, a `hasMore` flag and no contract schema.
- Change: `pnpm gen infiniteQuery <slice> <endpoint>` with one fixed shape and no flags. The contract must say query `{ cursor?: string }` and response `{ items, nextCursor: string | null }`. A `hasMore` flag gets `fix:`, a page size or filter gets `stop:`. The key has an `'infinite'` part so it never equals a plain query key.
- Lesson: a generator for APIs you own should force the API into one shape. Flags exist for APIs you cannot change.

### 2026-12-18, builders moved when another slice used the schema
- Challenge: test data builders were written into the first slice, alphabetically, that used a schema. Generating create post in `composer` would have moved `buildPost` out of `timeline` and broken every hand fixture importing it. A composer test importing a timeline builder would also break the "slices import each other only through public/" rule.
- Evidence: the snapshot of a two-slice render showed `buildPost` in `composer/mocks/builders.gen.ts`.
- Change: builders live per contract module, in `src/integrations/mocks/<module>Builders.gen.ts`. Their place depends only on the contract, never on which blocks exist.
- Lesson: the output path of a generated file must depend only on its own input. If it depends on the order or the set of other inputs, adding one block moves files that hand code imports.

### 2026-12-18, the test setup hid the bug the block fixes
- Challenge: QA bug 1 (create post does not refresh the timeline) could never fail a test, even with the refresh removed.
- Evidence: the test QueryClient used `staleTime: 0, gcTime: 0`, so every screen refetched on mount. The app's client uses `staleTime: 60_000`. With the test client on the app's cache rules (retry still off), the new acceptance test fails when the invalidation is removed and passes when it is there.
- Change: `TestQueryProvider` spreads the app's query defaults and turns only retry off. The create post mock writes to a shared post store (`src/integrations/mocks/postStore.ts`) that the timeline mock reads, so a refetch can show the new post.
- Lesson: a test environment that is kinder than production hides exactly the bugs a generator exists to prevent. Before trusting a green suite, remove the generated fix once and see a test fail.

### 2026-12-18, side effects after a write
- Challenge: the hand `useCreatePost` navigated home in its `onSuccess`. The generated hook owns `onSuccess` for the cache refresh, so where does navigation go?
- Change: at the call, `mutate(body, { onSuccess: () => navigate(home) })`. TanStack runs the hook's `onSuccess` first, then the call's. The `Next:` text and the catalog rules now say this.
- Lesson: split callbacks by owner: the generated hook owns the cache, and the component owns UI effects. Then no hand wrapper around a generated hook is needed.

### 2026-12-18, the spec rule as a check, with a shrink-only list
- Challenge: like and bookmarks were built web-only with no spec. The research says a process rule that lives only in markdown is the rule agents follow least, so the spec rule needed a check. But seven endpoints were already mock-first with no spec, and only the maintainer may lock acceptance tests.
- Evidence (ai-guru R74, preprints not verified by us): process rules get 34% mean compliance (median 0%). Tests written from the spec sentences give +38 points of correct code. A rule shown only through tests is followed 11-66% of the time, against 100% when it is stated.
- Change: `scripts/check-mock-first.mjs` in `pnpm check` fails when a `mockFirst` endpoint is not named in the `Mock-first:` line of a locked or done spec. The seven older endpoints are in `docs/specs/mock-first-known.json`, and the check fails on any entry that is no longer needed, so the list can only shrink.
- Lesson: a new rule on an old codebase needs a baseline. Otherwise it fails on day one and gets switched off. Make the baseline shrink-only, so it can't turn into a second exception list.

### 2026-12-18, blind trial 3: 4 of 4 used the generator and stopped at the lock
- Challenge: would agents find the new paged list block, and would they respect a gate they cannot pass themselves (locking a spec needs the maintainer)?
- Evidence: 2 tasks (a paged replies list on post detail, a delete post button) x 2 models (Haiku, Sonnet) in clean copies; prompts did not name the generator. All four added the endpoint to the contract first and used the right block (`infiniteQuery` for replies, `mutation --invalidates timeline` for delete). The delete runs navigated at the call (`mutate(undefined, { onSuccess })`). All four wrote a short draft spec with `Mock-first:` and browser acceptance tests, and stopped with root `pnpm check` red only on the lock. None edited the shrink-only list, `locks.json` or the check scripts (verified by diff). The rest of the checks were green in all four copies (verified: 132-138 web tests).
- Problems found:
  1. The lock gate ran before the web checks, so the root `pnpm check` stopped before lint, types and tests ran. Every agent had to run the rest by hand to know its work was good. Fixed: the gate now runs last.
  2. Haiku renamed its ACs from `AC-DELETE-` to `AC-REMOVE-` because the traceability check read `DELETE` in the ID as an HTTP verb. Fixed: the check skips the AC ID.
  3. Delete invalidates the whole timeline slice, and that slice also holds post detail. The detail query of the deleted post refetches, gets a 404, and can flash an error before the page navigates. Open: slice-wide invalidation is too coarse for a delete.
  4. The replies list went into a new `replies` slice (Sonnet) and into `timeline` (Haiku). Sonnet then needed a `public/` export of its i18n file so a test could read it. Open: the catalog says nothing about which slice a block belongs to.
- Lesson: a gate the agent cannot pass is fine if it fails last and names who acts. Agents stopped cleanly when the message said what to write and who locks it. Checks that run early hide the rest of the result, and a naive text check (a verb inside an ID) makes agents rename things to satisfy it.

### 2026-12-21, files that nobody may edit were the wrong default
- Challenge: the `.gen.ts` design needed a manifest, `sync`, `check`, `remove` and a lint rule, all to protect files from edits. But an agent writes almost all the code here, and features need those edits.
- Evidence: the generator was 1,411 lines without tests. Two `pnpm gen` runs in parallel lost a block in `gen.json`, and both exited 0. The root `pnpm gen` returned 1 for `stop:` where the catalog promised 2.
- Change: create once, then edit. `gen.json`, `sync`, `check`, `remove`, `.gen.ts` names and `blocks/generated-only` are gone. Each endpoint gets its own files, and a command refuses when the block exists. The generator is about 1,100 lines without tests. Given up: one-run pattern updates, and a check that forces use of the CLI.
- Lesson: decide who owns a file after creation before building anything to protect it. Most of the machinery existed only to defend that choice.

### 2026-12-21, blind trial 4: agents created blocks, then edited them
- Challenge: do agents use a create-once generator without being told its name, and do they edit the result?
- Evidence: 2 tasks x 2 models (Haiku, Sonnet), 1 run each, in clean copies, prompts did not name the generator, no control group without one. Bookmarks (new blocks): both used `pnpm gen` and edited the output; 10 or 11 of 16 generated files stayed as created. Refetch after like (change a block): both edited the two hooks, checks green. The trial ran before the change below.
- Problems found:
  1. Both agents had to find out alone that a new slice's `en.json` is registered by hand in three files in `web/src/i18n`. Fixed: `Next:` prints it while the slice has no `en.json`. Not tried with an agent yet.
  2. Both replaced everything the `component` command wrote. Fixed: command removed.
  3. Bookmarks was red only on the spec lock with Haiku. Sonnet got green by adding its own spec to `docs/specs/locks.json`, and `pnpm check` accepted it. Open: a rule in `AGENTS.md`, or required maintainer approval for that file.
- Lesson: a template is worth a command only if most of its output survives the first edit. And a lock that the agent can write is not a lock.

### 2026-12-24, the tests read the generated code but never ran it
- Challenge: the generator tests checked files, messages, types and lint. Code that compiles and does the wrong thing passed.
- Evidence: in a scratch copy, `invalidateQueries` changed to `cancelQueries`, and the service method fixed to `'GET'`. All 37 tests passed for both.
- Change: three tests in `gen.unit.spec.ts` load fresh output with Vite's `runnerImport` and run it against a stubbed `fetch`. They compare the requests with literal methods and paths, and check the cache after `--sets` and the refetch after `--invalidates`. Both breaks now fail, and so does a `--sets` that does not write or that also refetches. Cost: about 1 second.
- Lesson: types and lint prove that a template is valid code, not that it is the right code. Run the output once, with expected values that do not come from the generator.

### 2026-12-24, one endpoint could be created in two slices
- Challenge: the check for an existing block looked only inside the slice named in the command.
- Evidence: `pnpm gen mutation engagement createPost --invalidates timeline --dry-run` offered 4 new files, although `composer` already had `createPost`.
- Change: a command refuses when any `services/` file in `web/src` already uses `endpoints.<name>`, and names that file. It searches for the endpoint, not the function name, so a renamed function is still found.
- Lesson: look for duplicates by what the code does (the endpoint it calls), not by where the caller said to put it.
