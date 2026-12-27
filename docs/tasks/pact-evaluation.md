# Pact: what it checks that our contract check does not

Created: 2026-12-22
Status: steps 1 to 6 done 2026-12-22, waiting for the maintainer's verdict (step 7)

## Goal

Know which contract breaks Pact catches by a repeatable pass/fail, and which of those `pnpm check` misses today. The result is a filled table and a keep-or-overturn verdict on the Pact rejection in `docs/decision-log.md` D-005. Adopting Pact is not part of this task.

"Deterministic" here means: the same code and the same contract files give the same verdict, with no person or model judging. A verdict that also depends on data someone had to record is marked "depends on recorded data".

## Why

- D-005 rejected Pact because api and web deploy together. It marks the research behind that as unreviewed, and the Pact point as inference.
- That reason may have a hole: a browser tab opened before a deploy keeps running the old web against the new api. Inference, to be tested in case 11.

## Guide

A 2025 Polish video on contract tests with Pact, .NET examples (transcript supplied by the maintainer 2026-12-22, not stored here). Use it as the list of features to check, not as proof. Confirm each one in the Pact docs (https://docs.pact.io/) and in a run. Summary, with video times:

| Feature | What the guide says it does | Time |
|---|---|---|
| Consumer test | Runs the real client against a mock server and writes the interactions to a JSON contract | 4:42 to 7:51 |
| Provider verification | Replays those requests against the real provider and fails if a response does not fit | 9:22 to 11:37 |
| Provider states | The consumer names the data it needs, the provider prepares it | 3:56 to 4:16 |
| Matchers | Check type or pattern instead of exact values | 8:00 to 8:46 |
| Message contracts | The same check for event schemas | 8:46 |
| Pending contracts | A contract never verified before does not fail the provider build | 13:04 to 13:39 |
| Broker | Stores contracts and verification results per version | 13:39 to 21:18 |
| `can-i-deploy`, `record-deployment` | Says whether a version fits what runs in an environment. Reliable only if every deploy is recorded | 21:31 to 26:10 |
| Expand and contract | Renaming a field: add the new one, move consumers, remove the old one | 26:22 to 28:35 |

The guide also says that contracts can be read from a folder when both sides share a repo (11:48), and that contract tests are not for business logic (28:57).

## Break cases

Make each break on its own, run both checks, record the result, revert it. Use the auth endpoints, because they are real on both sides.

| # | Break | `pnpm check` | Pact, no broker | Pact with broker |
|---|---|---|---|---|
| 1 | api drops a response field web reads | fails: AC-CONTRACT-04, `login.acceptance` | fails: provider verification | not run |
| 2 | api renames that field | fails: AC-CONTRACT-04, `login.acceptance` | fails: provider verification | not run |
| 3 | api changes its type | fails: AC-CONTRACT-04, `login.acceptance` | fails: provider verification | not run |
| 4 | api adds a field the contract does not list | fails: AC-CONTRACT-04 (`unknown key`), `login.acceptance` | passes | not run |
| 5 | api returns another success status | fails: AC-CONTRACT-03, `login.acceptance` | fails: provider verification | not run |
| 6 | api returns another `Content-Type` | **passes** | fails: provider verification | not run |
| 7 | api changes a route's path or method | fails: AC-CONTRACT-01, `login.acceptance` | fails: provider verification (404) | not run |
| 8 | web sends a wrong request body | fails: AC-LOGIN-19 (web), `LoginPage.browser.spec` | fails: consumer test | not run |
| 9 | web reads a field the api never sends | fails: `tsc` in web | depends on recorded data: passes if only the web code changes, fails once the field is in the contract | not run |
| 10 | api drops a field web does not read | fails: AC-CONTRACT-04, `login.acceptance` | fails: provider verification | not run |
| 11 | new api, previous web version (open tab) | fails, but only in the locked `login.acceptance` specs (api and web). `contract.acceptance` and `tsc` pass | passes | fails: verification against the deployed web contract, and `can-i-deploy` says no. Depends on every deploy being recorded |
| 12 | shared schema and api change together, web usage does not | fails: `tsc` in web, `login.acceptance`, web login tests | fails: consumer test | not run |

"Not run": step 4 uses the broker only for case 11. Provider verification is the same command either way.

Notes on the rows:

- 1, 2, 3, 4, 6 and 10 break `/me`. 5 and 8 break login. 7 was run twice: another path for `/me`, another method for login.
- 6: auth services call `response.json()`, which ignores the header, so auth keeps working. Services on `ofetch` (timeline, composer, engagement) would break: with `text/plain`, `ofetch` returned a string instead of an object.
- 10: web does not use `email` from `/me`, but `fetchMe` parses it with the shared schema. So web really breaks, and the consumer test cannot leave the field out.
- 11: api, contract and web all rename `id` to `accountId`. The locked specs fail because they contain the literal body. When the maintainer approves the new shape and re-locks them, nothing is left that fails (inference from the list of failures). An endpoint without a locked api spec has no such protection.
- 12: a second variant makes `id` optional in the shared schema and drops it in the api. `tsc` and AC-CONTRACT-04 pass, and only the locked login spec fails. Pact fails in provider verification.

Cell values: `fails` (with the failing test or command), `passes`, `depends on recorded data`, `not applicable`.

## Rules for the trial

- Work on a throwaway branch or worktree. No Pact dependency, contract file or broker config reaches `main`.
- Do not edit locked specs or `contract.acceptance.spec.ts` to make a case work.
- Provider side: the app from `createApp(deps)` with in-memory repositories, the same seam as `docs/specs/api-contract.md`.
- Broker only locally, in Docker. Send nothing to a hosted service.

## Results

### Docs (step 1)

| Question | Answer | Source |
|---|---|---|
| Current version | 17.1.6, published 2026-12-22. The trial used 17.1.5, because pnpm's release-age guard had to be switched off for a package that new | npm registry |
| Our Node version | Supported: `engines` is `>=22`, we use 26.12.1. The trial ran on it | npm registry |
| Do consumer tests need Node | Yes. "Pact requires a Node runtime", browser test runners are not possible. The trial calls the web services from a Node test and adds the mock server's address to the relative paths | https://github.com/pact-foundation/pact-js/blob/master/docs/troubleshooting.md |

| Feature in the guide | Docs | Seen in a run |
|---|---|---|
| Consumer test | confirmed, https://github.com/pact-foundation/pact-js/blob/master/docs/consumer.md | yes |
| Provider verification, contracts from a folder | confirmed (`pactUrls`), https://github.com/pact-foundation/pact-js/blob/master/docs/provider.md | yes |
| Provider states | confirmed, https://docs.pact.io/getting_started/provider_states | yes |
| Matchers | confirmed, https://github.com/pact-foundation/pact-js/blob/master/docs/matching.md | yes, `integer` and `string` |
| Message contracts | confirmed, https://github.com/pact-foundation/pact-js/blob/master/docs/messages.md | no, we have no events |
| Pending contracts | confirmed, https://docs.pact.io/pact_broker/advanced_topics/pending_pacts. Off by default, and it needs a broker | yes |
| Broker, `can-i-deploy`, `record-deployment` | confirmed, https://docs.pact.io/pact_broker/can_i_deploy and https://docs.pact.io/pact_broker/recording_deployments_and_releases | yes |
| Expand and contract | confirmed, https://docs.pact.io/faq. It is a way of working, not a check | no |
| Not for business logic | confirmed, https://docs.pact.io/consumer | not applicable |

### Repeat runs (step 3)

10 runs of the unbroken setup: 10 passed, and the contract file was identical each time.

### Broker (step 4)

- Case 11: the new api passes against the new web contract and fails against the deployed one. `can-i-deploy` exits 1.
- Pending: a new web contract that the api does not support yet passes with `enablePending: true` and fails with `false`.
- Deployment left unrecorded: the new web was treated as live but not recorded. `can-i-deploy` then said yes to the old api, which does not fit it. The check is only as good as the deploy script.
- Open tabs after the deploy: once the new web is recorded with `record-deployment`, the old web counts as replaced and is no longer checked, although old tabs may still be open. The docs describe `record-release` for several versions in use at once. Not tried.

### Cost (step 5)

| | Pact, no broker | Added by the broker |
|---|---|---|
| Dependencies | 1 direct dev dependency in api and in web, 108 packages, about 15 MB | 2 Docker images, 305 MB and 254 MB |
| Time | about 3.7 s for 2 endpoints (`pnpm check` takes about 29 s) | 2 to 6 s per command |
| Setup | 167 lines in 5 files, for 2 endpoints | a hosted broker with a database |
| Manual steps | each endpoint needs an interaction and a provider state, written by hand | publish, verify, `can-i-deploy` and `record-deployment` in every deploy |

### Verdict (step 6, proposed)

Keep the rejection of Pact, but correct its reason. "Api and web deploy together" does not cover open tabs.

Pact catches two things `pnpm check` misses, and a small addition closes each one. Both were tried in the trial worktree:

1. Case 6: assert `application/json` on the success responses in the contract spec. One line per test. It passes today and fails on the break. This covers the auth endpoints only: timeline, composer and engagement are `mockFirst`, so the api serves no response to check yet, and each needs the same line when its api is real.
2. Case 11: run the existing contract spec a second time, with `@tddwitter/contract` pointing at the contract from the deployed commit (`git archive <commit> contract/src`) and a tolerant parse instead of the exact one. About 30 lines, no dependency, about 2 s. It passes unbroken, fails on case 11, and does not complain about an added field.

Limits of the second one: like the broker, it needs to know which commit is deployed, and it does not see tabs older than that. It also sends the requests written in the spec, not those the old web sent. No deploy is planned (`deploy-ready.md`), so it can wait until the first one. The contract acceptance spec is also where A3 in `building-blocks-generator.md` adds its check.

Pact is worse in one case: it accepts a field the contract does not list (case 4), which `pnpm check` refuses on purpose.

Pact becomes worth a new look when web and api stop sharing a repo or a second team or client appears, the same trigger D-005 already names.

Trial code: `~/Projects/tddwitter-pact-trial` (detached worktree, uncommitted).

## Next

1. [x] Check in the official docs: the current `@pact-foundation/pact` version, support for our Node version, whether consumer tests need Node (our web tests run in a browser), and each feature in the guide table. Note the link per answer.
2. [x] Fill the `pnpm check` column.
3. [x] Smallest Pact setup without a broker: one consumer contract for login and `/me`, one provider verification. Fill the second column. Run the unbroken setup 10 times and record any verdict that changes.
4. [x] Add a local broker only for case 11, and for pending contracts and `can-i-deploy`. Test `can-i-deploy` once with a deployment left unrecorded.
5. [x] Record the cost: new dependencies, added seconds, lines of setup, manual steps.
6. [x] Verdict for the maintainer. If Pact catches nothing that `pnpm check` misses, D-005 stands. If it does, first ask whether a small addition to the current check closes the gap (see A3 in `building-blocks-generator.md`).
7. [ ] After the maintainer decides, append a new entry to `docs/decision-log.md` and delete this file.
