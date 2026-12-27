import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';

const webRoot = fileURLToPath(new URL('../..', import.meta.url));
const fixtureDir = join(webRoot, 'src', 'zzHouseLintFixture');

const lint = (jsx: string) => {
  mkdirSync(fixtureDir, { recursive: true });
  const file = join(fixtureDir, 'X.tsx');
  writeFileSync(
    file,
    `export const X = ({ size, look }: { size: string; look: string }) => ${jsx};\n`,
  );
  return spawnSync(
    join(webRoot, 'node_modules', '.bin', 'oxlint'),
    ['-c', join(webRoot, '.oxlintrc.json'), file],
    { encoding: 'utf8', cwd: webRoot },
  ).stdout;
};

afterAll(() => rmSync(fixtureDir, { recursive: true, force: true }));

const className = (before: string, after: string, value = 'size') =>
  `<p className={\`${before}\${${value}}${after}\`} />`;

describe('no-class-name-interpolation', () => {
  const rule = 'house(no-class-name-interpolation)';

  it.each([
    className('p-', ''),
    className('p-[', 'px]'),
    className('', '-4 flex'),
  ])('fails on %s', (jsx) => {
    expect(lint(jsx)).toContain(rule);
  });

  it.each([
    className('flex ', ' p-4'),
    className('', ' flex'),
    className('flex ', '', "size ? 'p-4' : 'p-2'"),
  ])('accepts %s', (jsx) => {
    expect(lint(jsx)).not.toContain(rule);
  });
});

describe('no-literal-text', () => {
  const rule = 'house(no-literal-text)';

  it.each([
    '<p>Search</p>',
    '<input placeholder="Search" />',
    '<nav aria-label="Primary" />',
    "<img src={size} alt={'Avatar'} />",
  ])('fails on %s', (jsx) => {
    expect(lint(jsx)).toContain(rule);
  });

  it.each([
    '<img src={size} alt="" />',
    '<nav aria-label={look} className="flex" id="main" />',
  ])('accepts %s', (jsx) => {
    expect(lint(jsx)).not.toContain(rule);
  });
});
