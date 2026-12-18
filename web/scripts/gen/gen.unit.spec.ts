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
import * as z from 'zod/mini';

import { planQuery } from './blocks/query.ts';
import { describeEndpoint, type EndpointInfo } from './contract.ts';

const likeMetadata: EndpointInfo = {
  name: 'likeMetadata',
  method: 'GET',
  params: ['postId'],
  response: {
    module: 'engagement',
    typeName: 'LikeMetadata',
    fixture: { isLiked: false, likeCount: 1 },
  },
};

const trending: EndpointInfo = {
  name: 'trending',
  method: 'GET',
  params: [],
  response: {
    module: 'engagement',
    typeName: 'Trending',
    fixture: { tags: [] },
  },
};

const mockServer = `import { createAuthHandlers } from 'src/core/auth/mocks/authHandlers';

const handlers = [...createAuthHandlers()];

export const worker = setupWorker(...handlers);
`;

const reader =
  (files: Record<string, string>) =>
  (path: string): string | undefined =>
    files[path];

const asObject = (changes: Map<string, string>) =>
  Object.fromEntries([...changes].sort(([a], [b]) => a.localeCompare(b)));

describe('planQuery', () => {
  it('creates a new slice and registers its handlers', () => {
    const changes = planQuery(
      'engagement',
      likeMetadata,
      reader({ 'src/integrations/mockServer.ts': mockServer }),
    );

    expect(asObject(changes)).toMatchSnapshot();
  });

  it('adds a second endpoint to the files the first one created', () => {
    const first = planQuery(
      'engagement',
      likeMetadata,
      reader({ 'src/integrations/mockServer.ts': mockServer }),
    );
    const second = planQuery(
      'engagement',
      trending,
      reader(Object.fromEntries(first)),
    );

    expect([...second.keys()].sort()).toEqual([
      'src/engagement/hooks/useTrending.ts',
      'src/engagement/mocks/builders.ts',
      'src/engagement/mocks/engagementHandlers.ts',
      'src/engagement/queries/engagementQueries.ts',
      'src/engagement/services/engagementService.ts',
    ]);
    expect(asObject(second)).toMatchSnapshot();
  });

  it('reuses a builder that already exists', () => {
    const first = planQuery(
      'engagement',
      likeMetadata,
      reader({ 'src/integrations/mockServer.ts': mockServer }),
    );
    const files = Object.fromEntries(first);
    delete files['src/engagement/hooks/useLikeMetadata.ts'];
    const again = planQuery(
      'engagement',
      { ...likeMetadata, name: 'postLikes' },
      reader(files),
    );

    expect(again.has('src/engagement/mocks/builders.ts')).toBe(false);
    expect(again.get('src/engagement/mocks/engagementHandlers.ts')).toContain(
      'mockEndpoint(endpoints.postLikes, ({ ok }) => ok(buildLikeMetadata()))',
    );
  });

  it('gives the same output for the same input', () => {
    const files = reader({ 'src/integrations/mockServer.ts': mockServer });

    expect(asObject(planQuery('engagement', likeMetadata, files))).toEqual(
      asObject(planQuery('engagement', likeMetadata, files)),
    );
  });

  it.each([
    [
      'a write endpoint',
      'engagement',
      { ...likeMetadata, method: 'POST' },
      /GET only/,
    ],
    [
      'no response schema',
      'engagement',
      { ...likeMetadata, response: undefined },
      /no response schema/,
    ],
    [
      'a slice name with a dash',
      'like-button',
      likeMetadata,
      /must be a folder/,
    ],
  ] as const)('refuses %s', (_, slice, endpoint, message) => {
    expect(() =>
      planQuery(slice, endpoint as EndpointInfo, reader({})),
    ).toThrow(message);
  });

  it('refuses an endpoint the slice already has', () => {
    const first = planQuery(
      'engagement',
      likeMetadata,
      reader({ 'src/integrations/mockServer.ts': mockServer }),
    );

    expect(() =>
      planQuery('engagement', likeMetadata, reader(Object.fromEntries(first))),
    ).toThrow('`fetchLikeMetadata` already exists');
  });

  it('refuses a handlers file without the slice array', () => {
    expect(() =>
      planQuery(
        'timeline',
        likeMetadata,
        reader({
          'src/timeline/mocks/timelineHandlers.ts':
            'export const createTimelineHandler = () => handler;\n',
        }),
      ),
    ).toThrow('has no top-level array `createTimelineHandlers`');
  });
});

describe('describeEndpoint', () => {
  const tagSchema = z.object({
    name: z.string(),
    createdAt: z.iso.datetime(),
    kind: z.enum(['topic', 'user']),
    owner: z.nullable(z.string()),
    note: z.optional(z.string()),
  });
  const modules = [
    {
      name: 'tags',
      source: 'export type Tag = z.infer<typeof tagSchema>;',
      exports: { tagSchema },
    },
  ];

  it('reads params, type name and a fixture that passes the schema', () => {
    const info = describeEndpoint(
      'tag',
      { tag: { method: 'GET', path: '/api/tags/:tagId', response: tagSchema } },
      modules,
    );

    expect(info).toEqual({
      name: 'tag',
      method: 'GET',
      params: ['tagId'],
      response: {
        module: 'tags',
        typeName: 'Tag',
        fixture: {
          name: 'name',
          createdAt: '2026-01-01T00:00:00.000Z',
          kind: 'topic',
          owner: null,
        },
      },
    });
    expect(tagSchema.safeParse(info.response?.fixture).success).toBe(true);
  });

  it('names the missing step when the endpoint is not in the contract', () => {
    expect(() => describeEndpoint('tag', {}, modules)).toThrow(
      'Add it there first',
    );
  });

  it('refuses a response schema that is not exported', () => {
    expect(() =>
      describeEndpoint(
        'tag',
        {
          tag: {
            method: 'GET',
            path: '/api/tags',
            response: z.object({ name: z.string() }),
          },
        },
        modules,
      ),
    ).toThrow('must be exported');
  });

  it('refuses a schema type it has no default for', () => {
    const mapSchema = z.object({ counts: z.record(z.string(), z.number()) });

    expect(() =>
      describeEndpoint(
        'counts',
        { counts: { method: 'GET', path: '/api/counts', response: mapSchema } },
        [
          {
            name: 'counts',
            source: 'export type Map ',
            exports: { mapSchema },
          },
        ],
      ),
    ).toThrow('no default for schema type "record"');
  });
});

describe('pnpm gen', () => {
  const gen = fileURLToPath(new URL('./gen.ts', import.meta.url));

  const tempRoot = () => {
    const root = mkdtempSync(join(tmpdir(), 'gen-'));
    mkdirSync(join(root, 'src', 'integrations'), { recursive: true });
    writeFileSync(join(root, 'src/integrations/mockServer.ts'), mockServer);
    return root;
  };

  const run = (root: string, ...args: string[]) =>
    spawnSync('node', [gen, ...args, '--root', root], { encoding: 'utf8' });

  it('writes formatted files for a real contract endpoint', () => {
    const root = tempRoot();

    const result = run(root, 'query', 'likes', 'likeMetadata');

    expect(result.stderr).toBe('');
    expect(result.status).toBe(0);
    expect(
      readFileSync(join(root, 'src/likes/hooks/useLikeMetadata.ts'), 'utf8'),
    ).toBe(
      [
        "import { useQuery } from '@tanstack/react-query';",
        "import { likesQueries } from '../queries/likesQueries';",
        '',
        'export const useLikeMetadata = (postId: string) =>',
        '  useQuery(likesQueries.likeMetadata(postId));',
        '',
      ].join('\n'),
    );
  });

  it('writes nothing when it refuses', () => {
    const root = tempRoot();

    const result = run(root, 'query', 'likes', 'like');

    expect(result.status).toBe(1);
    expect(result.stderr).toBe(
      'gen: "like" is POST; the query block reads data with GET only\n',
    );
    expect(existsSync(join(root, 'src/likes'))).toBe(false);
  });

  it('lists the blocks when called with no arguments', () => {
    const result = spawnSync('node', [gen], { encoding: 'utf8' });

    expect(result.stdout).toContain('query: Read one api response');
    expect(result.stdout).toContain('not for:');
  });
});
