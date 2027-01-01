# Unused translations: a check that reports them

Created: 2026-12-28
Status: not started

## Goal

`pnpm check` fails when a key in a feature's `en.json` is used nowhere in the web code. Today a removed feature can leave its texts behind and every check stays green.

## Known

Checked on `main` at `81de3c3e`, 79 keys in 4 files:

- Three keys are unused: `core.greeting`, `core.welcome` and `timeline.empty`. The empty timeline shows `timeline.noPosts`, so `timeline.empty` is a leftover, not a missing screen.
- Nothing built into react-intl or FormatJS compares the texts with the code.
- Libraries tried on a clone:

| Tool | Result |
|---|---|
| `i18next-cli status --unused` 1.100.0 | the three keys and one false report, `core.error.refreshFailed`. Made for i18next, needs the four files merged first. Its `extract` command deletes keys |
| `@lingual/i18n-check` 0.9.5 | reports every key as unused, because it cannot read `t('key')` |
| `i18n-unused` 0.21.0 | more false than correct reports, and exits 0 |
| text search for each key in quotes | exactly the three keys, no false report |

Proposal: a script with the text search, no new dependency. Go back to `i18next-cli` if keys built from strings become common in the product code, because it can resolve typed ones.

## Next

1. [ ] Write the tests, then the script `check-unused-translations.mjs` in `scripts/`, and add it to the root `check`. Done when all of these are tested:
   - It finds the text files itself (`web/src/*/i18n/en.json`), so a new feature is covered without a change.
   - A key counts as used when it stands in single, double or backtick quotes in a `.ts` or `.tsx` file under `web/src`.
   - Spec files, `__tests__` and `mocks` do not count. A key used only there is reported, and the message says so.
   - `core.error` does not count as used because `core.error.refreshFailed` is.
   - An allowed key needs a reason, and an allowed key that is used again or deleted fails the check, as in `check-removed-words.mjs`.
   - It fails when it finds no text files or no keys, so a moved folder cannot turn it off.
   - It only reports. It never deletes a key.
2. [ ] Delete the three unused keys. Same PR, otherwise the check is red.
3. [ ] Remove the `*.json` declaration from `web/src/env.d.ts`, if `pnpm check` and `pnpm build` stay green. With it, `tsc` accepts an import of a deleted `en.json`. Seen in a small test project, not tried here. Done when deleting one `en.json` in a scratch copy makes `tsc` fail.

## Not covered

- A key used in a component that nothing renders counts as used. That needs a dead-code tool such as knip.
- A key built from strings in product code is reported as unused. There is none today; write the full key or allow it with a reason.
