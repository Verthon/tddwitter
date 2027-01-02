# Dependency vulnerabilities

Created: 2026-12-29

## Goal

Known high and critical vulnerabilities in our packages are fixed or have a written reason, and new ones are noticed without a person looking for them.

**Done when:** `pnpm audit` reports nothing high or critical without a recorded reason, the api image holds only what it runs, and step 6 is in place. Then delete this task file.

## State on 2026-12-29

`pnpm audit`: 129 findings (3 critical, 62 high, 59 moderate, 5 low). `pnpm audit --prod`: 68, all from four direct packages:

| Package | Now | Findings | Fixes all of them | Latest in the same major |
|---|---|---|---|---|
| `hono` | 4.11.3 | 46 | 4.13.26 | 4.13.28 |
| `react-router` | 7.9.3 | 17 | 7.18.5 | 7.18.8 |
| `@hono/node-server` | 1.19.6 | 4 | 1.19.18 | 1.19.20 |
| `zod` | 4.2.1 | 1 | 4.6.6 | 4.6.7 |

Many of these are in features we do not use, such as server rendering in `react-router`. The updates stay inside the major version, so updating is cheaper than judging each finding.

Most of the rest comes through `@tailwindcss/postcss` and `@rsdoctor/rspack-plugin`.

## Next

One branch per step. `pnpm check`, `pnpm test:db`, `pnpm smoke` and `pnpm build` are green after each.

1. [x] Vite 8.3.5 to 8.3.8 in `web` and `api`. CVE-2026-140097 is critical and on the CISA list of exploited vulnerabilities. It needs a dev server that is open to the network. No `--host` or `server.host` was found here, so the risk is low, but the update is small.
2. [x] The four packages in the table. Do not go to the next major version in this step.
3. [ ] Take dev packages out of the api image. `api/Dockerfile` runs `pnpm deploy` without `--prod`, so Vite, Vitest and the linters ship too, and `pnpm audit --prod` does not count them.
   - Trap: the container runs `tsx` and `node-pg-migrate`, and both are in `devDependencies`. Move them to `dependencies` first, or replace them. `node-pg-migrate` also has findings (`cross-spawn`, `minimatch`); check whether 9.x fixes them.
4. [ ] Remove `@rsdoctor/rspack-plugin` if nobody uses `build:analyze`. It serves one script and brings about 14 findings. If it stays, use 1.5.16 or later.
5. [x] Update `@tailwindcss/postcss` 4.1.13 together with `tailwindcss`. Most of its findings are in `tar`, which it uses at install time. Check the look of the app after it.
6. [ ] Keep it this way:
   - a scheduled update pull request, with a delay of some days on new versions and no delay for security fixes
   - `pnpm audit` in CI: decide what blocks a merge. A new finding must not block an unrelated pull request without a way to record an exception (GHSA id, reason, owner, review date)
   - scout rule: an agent that changes code around a package also checks whether it is outdated, replaceable or not needed. An update goes in its own pull request
   - fewer packages: try `npx @e18e/cli analyze` (early development, per its README) and the `ban-dependencies` rule of `@e18e/eslint-plugin`, which can run in oxlint as a JS plugin. Keep them only if they find something here

After 2027-01-03 20:33 UTC: remove `minimumReleaseAgeExclude` from `pnpm-workspace.yaml`. It lets `@tanstack/eslint-plugin-query@5.109.0`, which `web/.oxlintrc.json` needs, pass the 7-day `minimumReleaseAge` early.

## Limits of "fewer packages"

It helps with build tools: steps 4 and 5 cover two packages with a large part of the dev findings. It does not help with `hono` or `react-router`, where the findings are in the package itself. Those need updates.

## Background

Research, not reviewed by the maintainer: `~/Projects/advisors/security/research/raw/2026-12-29-dev-deps-triage.md`, `2026-12-29-dev-deps-ci-install.md`, `2026-12-29-dev-deps-unfixable.md` and `2026-12-29-dev-deps-in-bundle.md` in the same folder.
