import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';

const webRoot = fileURLToPath(new URL('../..', import.meta.url));
const fixtureDir = join(webRoot, 'src', 'zzLintFixture');

const lint = (path: string, code: string) => {
  const full = join(fixtureDir, path);
  mkdirSync(join(full, '..'), { recursive: true });
  writeFileSync(full, code);
  return spawnSync(
    join(webRoot, 'node_modules', '.bin', 'oxlint'),
    ['-c', join(webRoot, '.oxlintrc.json'), full],
    { encoding: 'utf8', cwd: webRoot },
  ).stdout;
};

afterAll(() => rmSync(fixtureDir, { recursive: true, force: true }));

describe('building-block lint rules', () => {
  it.each([
    [
      'blocks(no-local-retry)',
      'queries/x.ts',
      'export const x = { retry: 3 };\n',
    ],
    [
      'blocks(no-hook-on-error)',
      'hooks/x.ts',
      'export const x = { onError: () => undefined };\n',
    ],
    [
      'no-restricted-globals',
      'services/x.ts',
      "export const x = () => fetch('/api/x');\n",
    ],
  ])('%s fails on %s', (rule, path, code) => {
    expect(lint(path, code)).toContain(rule);
  });
});
