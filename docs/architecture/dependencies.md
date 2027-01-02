# Dependencies

Purpose: how fast a known vulnerability is fixed, and how packages are added and updated. Why: D-034.

## Vulnerabilities

The clock starts when a fixed version exists or when we first see the finding, whichever is later. The first matching row applies.

| Finding | Fix it | Checked by |
|---|---|---|
| Known to be exploited, or code execution or file read in a dev server or CI tool | within 3 days | noticed by the `Audit` workflow if high or critical. The deadline: not checked |
| High or critical in a production package | before the next merge | `pnpm audit --prod --audit-level high` in the `check` job |
| High or critical in a dev package | within 30 days | noticed by the `Audit` workflow, which runs daily and stays red until it is fixed or recorded. The deadline: not checked |
| Everything else | with the next planned update | not checked |

A package that runs in the api container is a production package, also when it is a tool such as `tsx`. The image is built with `pnpm deploy --prod`, so a tool left in `devDependencies` is missing there and `pnpm smoke` fails.

## Exceptions

When a fix does not exist or cannot be used yet, list the one advisory in `pnpm-workspace.yaml`, never a whole package. The comment says why, and when to look again. The comment and the date: not checked.

```yaml
audit:
  ignore:
    # <why it is safe to wait>. Review: <YYYY-MM-DD>
    - GHSA-xxxx-xxxx-xxxx
```

## Updates

- A new version waits 7 days: `minimumReleaseAge` in `pnpm-workspace.yaml`. When a fix cannot wait, add its exact version to `minimumReleaseAgeExclude` and remove it after the 7 days. The removal: not checked.
- Dependabot opens the planned updates each month: one pull request for all minor and patch versions, one for each major. Config: `.github/dependabot.yml`.
- An agent that changes code around a package also looks whether the package is outdated, replaceable or not needed. An update goes in its own pull request. Not checked.
