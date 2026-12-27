import { spawn, spawnSync } from 'node:child_process';
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  InfiniteQueryObserver,
  QueryClient,
  QueryClientProvider,
  QueryObserver,
} from '@tanstack/react-query';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { runnerImport } from 'vite';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import type { Project } from './command.ts';
import { commands } from './commands.ts';
import { query } from './commands/query.ts';

const gen = fileURLToPath(new URL('./gen.ts', import.meta.url));
const webRoot = fileURLToPath(new URL('../..', import.meta.url));
const roots: string[] = [];

afterAll(() => {
  for (const root of roots) rmSync(root, { recursive: true, force: true });
});

const write = (root: string, path: string, content: string) => {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), content);
};

const project = (files: Record<string, string> = {}) => {
  const root = mkdtempSync(join(tmpdir(), 'gen-'));
  roots.push(root);
  for (const [path, content] of Object.entries(files)) {
    write(root, path, content);
  }
  return root;
};

const run = (root: string, line: string) =>
  spawnSync('node', [gen, ...line.split(' '), '--root', root], {
    encoding: 'utf8',
  });

const linkWeb = (root: string) => {
  symlinkSync(join(webRoot, 'node_modules'), join(root, 'node_modules'));
  write(
    root,
    'tsconfig.json',
    JSON.stringify({
      extends: join(webRoot, 'tsconfig.json'),
      compilerOptions: {
        paths: { 'src/*': ['./src/*', join(webRoot, 'src/*')] },
      },
      include: ['src', join(webRoot, 'src/env.d.ts')],
    }),
  );
};

const snapshot = (root: string): Record<string, string> =>
  Object.fromEntries(
    readdirSync(root, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => join(entry.parentPath, entry.name))
      .sort()
      .map((path) => [path.slice(root.length + 1), readFileSync(path, 'utf8')]),
  );

const ready = {
  'src/engagement/queries/likeMetadataQuery.ts':
    'export const likeMetadataQuery = 1;\n',
  'src/timeline/queries/timelineKeys.ts': 'export const timelineKeys = 1;\n',
};

const examples = commands.flatMap((command) =>
  command.examples.map((example) => example.replace('pnpm gen ', '')),
);

describe.each(examples)('pnpm gen %s', (line) => {
  const start = line.startsWith('mutation') ? ready : {};

  it('creates files, then refuses a second run and keeps manual edits', () => {
    const root = project(start);
    const first = run(root, line);
    expect(first.stderr).toBe('');
    expect(first.status).toBe(0);

    const created = Object.entries(snapshot(root)).filter(
      ([path]) => !(path in start),
    );
    expect(created).not.toEqual([]);
    for (const [path, content] of created) {
      expect(first.stdout).toContain(`created web/${path}`);
      write(root, path, `${content}// edited by hand\n`);
    }
    const edited = snapshot(root);

    const second = run(root, line);
    expect(second.status).toBe(1);
    expect(second.stderr).toMatch(/^fix: .* already exists in web\/src\//);
    expect(snapshot(root)).toEqual(edited);
  });

  it('writes nothing on a dry run', () => {
    const root = project(start);

    const result = run(root, `${line} --dry-run`);

    expect(result.status).toBe(0);
    expect(result.stdout).toContain('would create web/src/');
    expect(snapshot(root)).toEqual(start);
  });
});

describe('generated code', () => {
  it('passes the type check and lint before anyone edits it', () => {
    const root = project();
    for (const line of [
      ...examples,
      'mutation timeline unlike --invalidates timeline --invalidates engagement',
      'mutation core/auth logout --invalidates timeline',
    ]) {
      expect(run(root, line).stderr).toBe('');
    }
    linkWeb(root);
    symlinkSync(join(webRoot, 'scripts'), join(root, 'scripts'));
    copyFileSync(join(webRoot, '.oxlintrc.json'), join(root, '.oxlintrc.json'));
    const bin = (name: string, ...args: string[]) =>
      spawnSync(join(webRoot, 'node_modules', '.bin', name), args, {
        cwd: root,
        encoding: 'utf8',
      });

    expect(bin('tsc', '--noEmit').stdout).toBe('');
    const lint = bin('oxlint', '--deny-warnings', 'src');
    expect(lint.status).toBe(0);
  });
});

describe('generated code at run time', () => {
  const root = project();
  const oldPost = {
    id: 'p1',
    avatar: 'a.png',
    username: 'ann',
    content: 'old',
    timestamp: '2026-01-01',
  };
  const newPost = { ...oldPost, id: 'p2', content: 'new' };
  let client: QueryClient;

  const load = async (path: string) => {
    const { module } = await runnerImport<Record<string, any>>(
      join(root, 'src', path),
      { root, configFile: false, resolve: { tsconfigPaths: true } },
    );
    return module;
  };

  const mockApi = (...replies: object[]) => {
    const calls: string[] = [];
    vi.stubGlobal(
      'fetch',
      async (url: string, init: { method: string; body?: string }) => {
        calls.push([init.method, url, init.body].filter(Boolean).join(' '));
        return Response.json({ ...replies.shift(), notInContract: true });
      },
    );
    return calls;
  };

  const renderHook = (hook: () => any) => {
    let result: any;
    const Probe = () => {
      result = hook();
      return null;
    };
    renderToString(
      createElement(QueryClientProvider, { client }, createElement(Probe)),
    );
    return result;
  };

  beforeAll(() => {
    for (const line of examples) run(root, line);
    linkWeb(root);
  });

  beforeEach(() => {
    client = new QueryClient({
      defaultOptions: { queries: { staleTime: Infinity } },
    });
  });

  afterEach(() => {
    client.clear();
    vi.unstubAllGlobals();
  });

  it('query reads, and mutation --sets writes its response into that query', async () => {
    const { likeMetadataQuery } = await load(
      'engagement/queries/likeMetadataQuery.ts',
    );
    const { useLikeMetadata } = await load(
      'engagement/hooks/useLikeMetadata.ts',
    );
    const { useLike } = await load('engagement/hooks/useLike.ts');
    const calls = mockApi(
      { isLiked: false, likeCount: 1 },
      { isLiked: true, likeCount: 2 },
    );
    const data = () => renderHook(() => useLikeMetadata('p1')).data;

    new QueryObserver(client, likeMetadataQuery('p1')).subscribe(() => {});
    await vi.waitFor(() =>
      expect(data()).toEqual({ isLiked: false, likeCount: 1 }),
    );
    await renderHook(() => useLike('p1')).mutateAsync();

    expect(data()).toEqual({ isLiked: true, likeCount: 2 });
    expect(client.isFetching()).toBe(0);
    expect(calls).toEqual([
      'GET /api/posts/p1/like',
      'POST /api/posts/p1/like',
    ]);
  });

  it('infiniteQuery sends the cursor and returns the items of all pages', async () => {
    const { timelineQuery } = await load('timeline/queries/timelineQuery.ts');
    const { useTimeline } = await load('timeline/hooks/useTimeline.ts');
    const calls = mockApi(
      { items: [newPost], nextCursor: 'c2' },
      { items: [oldPost], nextCursor: null },
    );

    const observer = new InfiniteQueryObserver(client, timelineQuery());
    await observer.fetchNextPage();
    expect(renderHook(useTimeline).data).toEqual([newPost]);
    await observer.fetchNextPage();

    const { data, hasNextPage } = renderHook(useTimeline);
    expect(data).toEqual([newPost, oldPost]);
    expect(hasNextPage).toBe(false);
    expect(calls).toEqual(['GET /api/timeline', 'GET /api/timeline?cursor=c2']);
  });

  it('mutation --invalidates sends the body and refetches the active query', async () => {
    const { timelineQuery } = await load('timeline/queries/timelineQuery.ts');
    const { useCreatePost } = await load('composer/hooks/useCreatePost.ts');
    const calls = mockApi({ items: [oldPost], nextCursor: null }, newPost, {
      items: [newPost, oldPost],
      nextCursor: null,
    });

    const observer = new InfiniteQueryObserver(client, timelineQuery());
    observer.subscribe(() => {});
    await vi.waitFor(() =>
      expect(observer.getCurrentResult().data).toEqual([oldPost]),
    );
    const created = await renderHook(useCreatePost).mutateAsync({
      content: 'new',
    });

    expect(created).toEqual(newPost);
    expect(calls).toEqual([
      'GET /api/timeline',
      'POST /api/posts {"content":"new"}',
      'GET /api/timeline',
    ]);
    expect(observer.getCurrentResult().data).toEqual([newPost, oldPost]);
  });
});

describe('texts of a new slice', () => {
  const step = 'register it by hand in three files in web/src/i18n';

  it.each(examples)('%s names the step', (line) => {
    const result = run(project(line.startsWith('mutation') ? ready : {}), line);

    expect(result.status).toBe(0);
    expect(result.stdout).toContain(step);
  });

  it.each([
    ['query engagement likeMetadata', 'src/engagement/i18n/en.json'],
    ['query core/auth likeMetadata', 'src/core/i18n/en.json'],
  ])('%s leaves it out when %s exists', (line, file) => {
    const result = run(project({ [file]: '{}' }), line);

    expect(result.status).toBe(0);
    expect(result.stdout).not.toContain(step);
  });
});

describe('refusals', () => {
  it.each([
    ['query likes likeMetada', 'no endpoint "likeMetada" in'],
    ['query likes like', '"like" is POST; a write uses'],
    ['query likes timeline', '"timeline" is a paged list'],
    ['query Likes likeMetadata', 'slice "Likes" must be a folder'],
    ['query likes', 'usage: pnpm gen query <slice> <endpoint>'],
    ['query likes likeMetadata --sets x', 'unknown flag --sets for query'],
    ['infiniteQuery likes postDetail', '"postDetail" needs a query'],
    ['mutation likes likeMetadata', '"likeMetadata" is GET; a read'],
    ['mutation likes like', 'a mutation refreshes the data'],
    ['mutation likes like --set x', 'did you mean "sets"?'],
    ['mutation likes like --sets', '--sets needs a value'],
    [
      'mutation likes like --sets likeMetadata',
      'Create it first: pnpm gen query likes likeMetadata',
    ],
    ['mutation likes like --sets timeline', '--sets timeline: a paged list'],
    [
      'mutation composer createPost --invalidates timelin',
      'did you mean "timeline"?',
    ],
    [
      'mutation engagement createPost --sets likeMetadata',
      '"createPost" returns Post',
    ],
    ['mutaton likes like', 'did you mean "mutation"?'],
  ])('%s', (line, message) => {
    const root = project(ready);

    const result = run(root, line);

    expect(result.stderr).toMatch(/^fix: /);
    expect(result.stderr).toContain(message);
    expect(result.status).toBe(1);
    expect(snapshot(root)).toEqual(ready);
  });

  it('refuses when the same hook is written by hand in another file', () => {
    const files = {
      'src/likes/hooks/likes.ts': 'export const useLikeMetadata = () => 1;\n',
    };
    const root = project(files);

    const result = run(root, 'query likes likeMetadata');

    expect(result.status).toBe(1);
    expect(result.stderr).toContain(
      '`useLikeMetadata` already exists in web/src/likes/hooks/likes.ts',
    );
    expect(snapshot(root)).toEqual(files);
  });

  it('refuses an endpoint that another slice already calls', () => {
    const root = project(ready);
    expect(
      run(root, 'mutation composer createPost --invalidates timeline').status,
    ).toBe(0);
    const before = snapshot(root);

    const result = run(
      root,
      'mutation engagement createPost --invalidates timeline',
    );

    expect(result.status).toBe(1);
    expect(result.stderr).toContain(
      'fix: web/src/composer/services/createPost.ts already calls "createPost"',
    );
    expect(snapshot(root)).toEqual(before);
  });

  it('stops when no block fits the endpoint', async () => {
    const searchEndpoint: Project = {
      has: () => false,
      findExport: () => {},
      findService: () => {},
      slicesWithKeys: () => [],
      endpoint: async () => ({
        name: 'search',
        method: 'GET',
        params: [],
        query: { term: 'string' },
        response: {
          module: 'timeline',
          typeName: 'Post',
          fixture: {},
          fields: {},
        },
      }),
    };

    await expect(
      query.create({ args: ['search', 'search'], flags: {} }, searchEndpoint),
    ).rejects.toMatchObject({ kind: 'stop' });
  });
});

describe('two runs at the same time', () => {
  const start = (root: string, line: string) =>
    new Promise<number | null>((resolve) => {
      spawn('node', [gen, ...line.split(' '), '--root', root]).on(
        'close',
        resolve,
      );
    });

  it('creates both blocks', async () => {
    const root = project();

    const codes = await Promise.all([
      start(root, 'query timeline postDetail'),
      start(root, 'infiniteQuery timeline timeline'),
    ]);

    expect(codes).toEqual([0, 0]);
    expect(Object.keys(snapshot(root))).toEqual(
      expect.arrayContaining([
        'src/timeline/hooks/usePostDetail.ts',
        'src/timeline/hooks/useTimeline.ts',
        'src/timeline/queries/timelineKeys.ts',
      ]),
    );
  });

  it('never leaves one endpoint in two slices', async () => {
    const root = project();

    const codes = await Promise.all([
      start(root, 'query alpha postDetail'),
      start(root, 'query beta postDetail'),
    ]);

    const owners = Object.keys(snapshot(root)).filter((path) =>
      path.endsWith('/services/fetchPostDetail.ts'),
    );
    expect(owners).toHaveLength(codes.filter((code) => code === 0).length);
    expect(owners.length).toBeLessThan(2);
  });
});

describe('help', () => {
  it.each(commands.map((command) => command.name))('%s --help', (name) => {
    const result = run(project(), `${name} --help`);

    expect(result.status).toBe(0);
    expect(result.stdout).toContain(`usage:    pnpm gen ${name}`);
  });
});
