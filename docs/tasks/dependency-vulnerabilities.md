# Dependency vulnerabilities

Created: 2026-12-29
Status: one step left. The rules are in `docs/architecture/dependencies.md`, the reasons in D-034.

## Next

1. [ ] After 2027-01-03 20:33 UTC: remove `minimumReleaseAgeExclude` from `pnpm-workspace.yaml`. It lets `@tanstack/eslint-plugin-query@5.109.0`, which `web/.oxlintrc.json` needs, pass the 7-day `minimumReleaseAge` early. Done when `pnpm install --frozen-lockfile` passes without it. Then delete this file.
