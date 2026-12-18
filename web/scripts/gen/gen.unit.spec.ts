import { spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const gen = fileURLToPath(new URL('./gen.ts', import.meta.url));

const tempRoot = (files: Record<string, string> = {}) => {
  const root = mkdtempSync(join(tmpdir(), 'gen-'));
  const all = {
    'src/integrations/mockServer.ts':
      'const handlers = [...generatedHandlers];\n',
    ...files,
  };
  for (const [path, content] of Object.entries(all)) {
    mkdirSync(join(root, path, '..'), { recursive: true });
    writeFileSync(join(root, path), content);
  }
  return root;
};

const run = (root: string, ...args: string[]) => {
  const result = spawnSync('node', [gen, ...args, '--root', root], {
    encoding: 'utf8',
  });
  const stdout = result.stdout.trimEnd().split('\n');
  return { ...result, lastLine: stdout.at(-1) };
};

const read = (root: string, path: string) =>
  readFileSync(join(root, path), 'utf8');

describe('pnpm gen', () => {
  it('records the block in gen.json and ends with what it wrote', () => {
    const root = tempRoot();

    const result = run(root, 'query', 'likes', 'likeMetadata');

    expect(result.stderr).toBe('');
    expect(result.status).toBe(0);
    expect(JSON.parse(read(root, 'gen.json'))).toEqual({
      blocks: [{ block: 'query', slice: 'likes', endpoint: 'likeMetadata' }],
    });
    expect(read(root, 'src/likes/hooks/likesHooks.gen.ts')).toContain(
      'export const useLikeMetadata = (postId: string) =>',
    );
    expect(result.lastLine).toBe('wrote: 6 created, 0 updated, 0 deleted');
  });

  it('changes nothing when the same command runs again', () => {
    const root = tempRoot();
    run(root, 'query', 'likes', 'likeMetadata');

    expect(run(root, 'query', 'likes', 'likeMetadata').lastLine).toBe(
      'nothing to change',
    );
    expect(run(root, 'sync').lastLine).toBe('nothing to change');
  });

  it('warns about tests when a block is run again with other flags', () => {
    const root = tempRoot();
    run(root, 'query', 'likes', 'likeMetadata');
    run(root, 'mutation', 'likes', 'like', '--sets', 'likeMetadata');

    const result = run(
      root,
      'mutation',
      'likes',
      'like',
      '--invalidates',
      'likes',
    );

    expect(result.status).toBe(0);
    expect(result.stdout).toContain('The block existed with other flags.');
    expect(JSON.parse(read(root, 'gen.json')).blocks[0]).toEqual({
      block: 'mutation',
      slice: 'likes',
      endpoint: 'like',
      invalidates: ['likes'],
    });
  });

  it('passes check after a run, and fails on a hand edit or an orphan file', () => {
    const root = tempRoot();
    run(root, 'query', 'likes', 'likeMetadata');
    expect(run(root, 'check').status).toBe(0);

    const hooks = join(root, 'src/likes/hooks/likesHooks.gen.ts');
    writeFileSync(hooks, `${readFileSync(hooks, 'utf8')}// edited\n`);
    writeFileSync(join(root, 'src/likes/old.gen.ts'), 'export {};\n');
    const result = run(root, 'check');

    expect(result.status).toBe(1);
    expect(result.stderr).toContain(
      'changed: web/src/likes/hooks/likesHooks.gen.ts',
    );
    expect(result.stderr).toContain(
      'not in gen.json: web/src/likes/old.gen.ts',
    );
    expect(run(root, 'sync').status).toBe(0);
    expect(run(root, 'check').status).toBe(0);
  });

  it('removes a block and its generated files', () => {
    const root = tempRoot();
    run(root, 'query', 'likes', 'likeMetadata');

    const result = run(root, 'remove', 'likes', 'likeMetadata');

    expect(result.status).toBe(0);
    expect(existsSync(join(root, 'src/likes/hooks/likesHooks.gen.ts'))).toBe(
      false,
    );
    expect(JSON.parse(read(root, 'gen.json'))).toEqual({ blocks: [] });
  });

  it('writes nothing on a dry run', () => {
    const root = tempRoot();

    const result = run(root, 'query', 'likes', 'likeMetadata', '--dry-run');

    expect(result.lastLine).toBe(
      'dry run, would write: 6 created, 0 updated, 0 deleted',
    );
    expect(existsSync(join(root, 'gen.json'))).toBe(false);
  });

  it('exits 1 with "fix:" when the input is wrong, writing nothing', () => {
    const root = tempRoot();

    const result = run(root, 'mutation', 'likes', 'like');

    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(/^fix: a mutation refreshes the data/);
    expect(existsSync(join(root, 'gen.json'))).toBe(false);
  });

  it('exits 2 with "stop:" and a line for the maintainer when no block fits', () => {
    const root = tempRoot({
      'src/timeline/queries/timelineQueries.ts':
        'export const timelineQueries = {};\n',
    });

    const result = run(
      root,
      'mutation',
      'composer',
      'like',
      '--invalidates',
      'timeline',
    );

    expect(result.status).toBe(2);
    expect(result.stderr).toMatch(/^stop: --invalidates timeline/);
    expect(result.stderr).toContain(
      'Tell the maintainer: "pnpm gen mutation composer like --invalidates timeline" stopped:',
    );
  });

  it.each([
    [
      ['mutation', 'likes', 'like', '--set', 'likeMetadata'],
      'fix: unknown flag --set (did you mean "--sets"?',
    ],
    [
      ['mutation', 'likes', 'like', '--sets'],
      'fix: --sets needs a value, e.g. --sets likeMetadata',
    ],
    [
      ['mutaton', 'likes', 'like'],
      'fix: unknown command "mutaton" (did you mean "mutation"?',
    ],
    [
      ['query', 'likes', 'likeMetadata', '--invalidates', 'x'],
      'fix: --sets and --invalidates belong to the mutation block, not to query',
    ],
    [
      ['mutation', 'likes', 'like', '--sets', 'a', '--sets', 'b'],
      'fix: pass one --sets <query>',
    ],
    [['query', 'likes'], 'fix: usage: pnpm gen query <slice> <endpoint>'],
  ])('refuses %j', (args, message) => {
    const result = run(tempRoot(), ...args);

    expect(result.status).toBe(1);
    expect(result.stderr.startsWith(message)).toBe(true);
  });

  it('lists the blocks when called with no arguments', () => {
    const result = spawnSync('node', [gen], { encoding: 'utf8' });

    expect(result.stdout).toContain('query: Read one api response');
    expect(result.stdout).toContain('mutation: Send one write');
  });

  it('shows one block with examples first when called without a slice', () => {
    const result = run(tempRoot(), 'mutation');

    expect(result.stdout.split('\n').slice(0, 2)).toEqual([
      'mutation: Send one write to the api and refresh the data it changes.',
      '  example:  pnpm gen mutation engagement like --sets likeMetadata',
    ]);
  });
});
