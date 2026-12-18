import { describe, expect, it } from 'vitest';
import * as z from 'zod/mini';

import { describeEndpoint, type EndpointInfo } from './contract.ts';
import { GenError, type GenErrorKind } from './errors.ts';
import {
  type Entry,
  parseManifest,
  removeEntry,
  upsertEntry,
} from './manifest.ts';
import { type Source, render } from './render.ts';

const likeMetadataSchema = z.object({
  isLiked: z.boolean(),
  likeCount: z.int(),
});
const likeCountSchema = z.object({ likeCount: z.int() });
const createPostRequestSchema = z.object({ content: z.string() });
const postSchema = z.object({ id: z.string(), content: z.string() });
const timelineSchema = z.object({ items: z.array(postSchema) });
const cursorQuery = z.object({ cursor: z.optional(z.string()) });
const feedPageSchema = z.object({
  items: z.array(postSchema),
  nextCursor: z.nullable(z.string()),
});
const flaggedPageSchema = z.object({
  items: z.array(postSchema),
  nextCursor: z.nullable(z.string()),
  hasMore: z.boolean(),
});
const inlinePageSchema = z.object({
  items: z.array(z.object({ id: z.string() })),
  nextCursor: z.nullable(z.string()),
});

const modules = [
  {
    name: 'engagement',
    source: 'export type LikeMetadata = 1; export type LikeCount = 1;',
    exports: { likeMetadataSchema, likeCountSchema },
  },
  {
    name: 'posts',
    source:
      'export type CreatePostRequest = 1; export type Post = 1; export type Timeline = 1; export type FeedPage = 1; export type FlaggedPage = 1; export type InlinePage = 1;',
    exports: {
      createPostRequestSchema,
      postSchema,
      timelineSchema,
      feedPageSchema,
      flaggedPageSchema,
      inlinePageSchema,
    },
  },
];

const endpoints = {
  likeMetadata: {
    method: 'GET',
    path: '/api/posts/:postId/like',
    response: likeMetadataSchema,
  },
  likeCount: { method: 'GET', path: '/api/likes', response: likeCountSchema },
  like: {
    method: 'POST',
    path: '/api/posts/:postId/like',
    response: likeMetadataSchema,
  },
  likeAll: { method: 'POST', path: '/api/likes', response: likeMetadataSchema },
  timeline: { method: 'GET', path: '/api/timeline', response: timelineSchema },
  createPost: {
    method: 'POST',
    path: '/api/posts',
    request: createPostRequestSchema,
    response: postSchema,
  },
  deletePost: { method: 'DELETE', path: '/api/posts/:postId' },
  feed: {
    method: 'GET',
    path: '/api/feed',
    query: cursorQuery,
    response: feedPageSchema,
  },
  userFeed: {
    method: 'GET',
    path: '/api/users/:userId/feed',
    query: cursorQuery,
    response: feedPageSchema,
  },
  feedNoQuery: { method: 'GET', path: '/api/feed2', response: feedPageSchema },
  feedWithLimit: {
    method: 'GET',
    path: '/api/feed3',
    query: z.object({ cursor: z.optional(z.string()), limit: z.int() }),
    response: feedPageSchema,
  },
  flaggedFeed: {
    method: 'GET',
    path: '/api/feed4',
    query: cursorQuery,
    response: flaggedPageSchema,
  },
  inlineFeed: {
    method: 'GET',
    path: '/api/feed5',
    query: cursorQuery,
    response: inlinePageSchema,
  },
  timelinePaged: {
    method: 'GET',
    path: '/api/feed6',
    query: cursorQuery,
    response: timelineSchema,
  },
} as const;

const describeFake = (name: string): EndpointInfo =>
  describeEndpoint(name, endpoints, modules);

const mockServer =
  'const handlers = [...createAuthHandlers(), ...generatedHandlers];\n';

const source = (files: Record<string, string> = {}): Source => {
  const all: Record<string, string> = {
    'src/integrations/mockServer.ts': mockServer,
    ...files,
  };
  return {
    read: (path) => all[path],
    list: (dir) =>
      Object.keys(all).filter((path) => path.startsWith(`${dir}/`)),
  };
};

const query = (slice: string, endpoint: string): Entry => ({
  block: 'query',
  slice,
  endpoint,
});

const infiniteQuery = (slice: string, endpoint: string): Entry => ({
  block: 'infiniteQuery',
  slice,
  endpoint,
});

const mutation = (
  slice: string,
  endpoint: string,
  refresh: { sets?: string; invalidates?: string[] },
): Entry => ({ block: 'mutation', slice, endpoint, ...refresh });

const run = (blocks: Entry[], files?: Record<string, string>) =>
  Object.fromEntries(
    [...render({ blocks }, describeFake, source(files))].sort(([a], [b]) =>
      a.localeCompare(b),
    ),
  );

const engagement = [
  query('engagement', 'likeMetadata'),
  mutation('engagement', 'like', { sets: 'likeMetadata' }),
];

describe('render', () => {
  it('writes a query and a mutation that sets it', () => {
    expect(run(engagement)).toMatchSnapshot();
  });

  it('sends the body and invalidates another slice through its public/', () => {
    expect(
      run([
        query('timeline', 'timeline'),
        mutation('composer', 'createPost', { invalidates: ['timeline'] }),
      ]),
    ).toMatchSnapshot();
  });

  it('gives the same output whatever the order of the blocks', () => {
    const blocks = [
      ...engagement,
      query('timeline', 'timeline'),
      mutation('composer', 'createPost', { invalidates: ['timeline'] }),
    ];

    expect(run([...blocks].reverse())).toEqual(run(blocks));
  });

  it('answers a mutation with no response with 204 and returns nothing', () => {
    const files = run([
      query('timeline', 'timeline'),
      mutation('timeline', 'deletePost', { invalidates: ['timeline'] }),
    ]);

    expect(files['src/timeline/services/timelineService.gen.ts']).toContain(
      'export const deletePost = async (postId: string) => {',
    );
    expect(files['src/integrations/mocks/generatedHandlers.gen.ts']).toContain(
      'mockEndpoint(endpoints.deletePost, ({ noContent }) => noContent()),',
    );
  });

  it('writes one builder per schema and reuses it across slices', () => {
    const files = run([...engagement, query('profile', 'likeMetadata')]);

    expect(
      Object.keys(files).filter((path) => path.includes('Builders.gen')),
    ).toEqual(['src/integrations/mocks/engagementBuilders.gen.ts']);
    expect(files['src/integrations/mocks/generatedHandlers.gen.ts']).toContain(
      "import { buildLikeMetadata } from 'src/integrations/mocks/engagementBuilders.gen';",
    );
  });

  it('keeps a builder in place when another slice starts using its schema', () => {
    const before = run([infiniteQuery('feed', 'feed')]);
    const after = run([
      infiniteQuery('feed', 'feed'),
      mutation('composer', 'createPost', { invalidates: ['feed'] }),
    ]);

    expect(after['src/integrations/mocks/postsBuilders.gen.ts']).toBe(
      before['src/integrations/mocks/postsBuilders.gen.ts'],
    );
  });

  it('writes a paged list that a mutation in another slice invalidates', () => {
    expect(
      run([
        infiniteQuery('feed', 'feed'),
        mutation('composer', 'createPost', { invalidates: ['feed'] }),
      ]),
    ).toMatchSnapshot();
  });

  it('keys a paged list apart from a plain query and puts path params in the key', () => {
    const files = run([
      infiniteQuery('feed', 'userFeed'),
      query('feed', 'likeMetadata'),
    ]);

    expect(files['src/feed/queries/feedQueries.gen.ts']).toContain(
      "queryKey: [...feedQueries.all(), 'userFeed', 'infinite', userId] as const,",
    );
    expect(files['src/feed/services/feedService.gen.ts']).toContain(
      'fetchUserFeed = async (userId: string, cursor: string | null)',
    );
  });

  it('marks every file as generated', () => {
    for (const content of Object.values(run(engagement))) {
      expect(
        content.startsWith('// Code generated by pnpm gen. DO NOT EDIT.'),
      ).toBe(true);
    }
  });

  it('writes nothing for an empty manifest', () => {
    expect(run([], { 'src/integrations/mockServer.ts': '' })).toEqual({});
  });
});

const refusal = (
  blocks: Entry[],
  files?: Record<string, string>,
): { kind: GenErrorKind; message: string } => {
  try {
    render({ blocks }, describeFake, source(files));
  } catch (error) {
    if (error instanceof GenError)
      return { kind: error.kind, message: error.message };
    throw error;
  }
  throw new Error('render did not refuse');
};

describe('render refuses', () => {
  it.each<
    [string, Entry[], Record<string, string> | undefined, GenErrorKind, RegExp]
  >([
    [
      'a slice name with a dash',
      [query('like-button', 'likeMetadata')],
      undefined,
      'fix',
      /must be a folder under src\/ in camelCase/,
    ],
    [
      'an unknown endpoint, with the closest name',
      [query('engagement', 'likeMetdata')],
      undefined,
      'fix',
      /did you mean "likeMetadata"/,
    ],
    [
      'a query on a write endpoint',
      [query('engagement', 'like')],
      undefined,
      'fix',
      /is POST; a write uses the mutation block/,
    ],
    [
      'a mutation on a read endpoint',
      [mutation('engagement', 'likeMetadata', { invalidates: ['engagement'] })],
      undefined,
      'fix',
      /is GET; a read uses the query block/,
    ],
    [
      'a mutation with no refresh',
      [mutation('engagement', 'like', {})],
      undefined,
      'fix',
      /^a mutation refreshes the data it changes .* Add --sets <query>/,
    ],
    [
      'a mutation with both refresh kinds',
      [
        query('engagement', 'likeMetadata'),
        mutation('engagement', 'like', {
          sets: 'likeMetadata',
          invalidates: ['engagement'],
        }),
      ],
      undefined,
      'fix',
      /^pass --sets or --invalidates, not both$/,
    ],
    [
      '--sets with a misspelt query',
      [
        query('engagement', 'likeMetadata'),
        mutation('engagement', 'like', { sets: 'likeMeta' }),
      ],
      undefined,
      'fix',
      /did you mean "likeMetadata"\? valid: likeMetadata/,
    ],
    [
      '--sets with a query not generated yet',
      [mutation('engagement', 'like', { sets: 'likeMetadata' })],
      undefined,
      'fix',
      /Generate it first: pnpm gen query engagement likeMetadata/,
    ],
    [
      '--sets with another schema',
      [
        query('engagement', 'likeCount'),
        mutation('engagement', 'like', { sets: 'likeCount' }),
      ],
      undefined,
      'fix',
      /returns LikeMetadata, "likeCount" holds LikeCount.*--invalidates engagement/,
    ],
    [
      '--sets without the param of the query key',
      [
        query('engagement', 'likeMetadata'),
        mutation('engagement', 'likeAll', { sets: 'likeMetadata' }),
      ],
      undefined,
      'stop',
      /has no path param postId/,
    ],
    [
      '--invalidates on a hand-written slice',
      [mutation('composer', 'createPost', { invalidates: ['timeline'] })],
      {
        'src/timeline/queries/timelineQueries.ts':
          'export const timelineQueries = {};',
      },
      'stop',
      /timeline has no generated queries; its queries are hand-written/,
    ],
    [
      '--invalidates on an unknown slice',
      [
        query('timeline', 'timeline'),
        mutation('composer', 'createPost', { invalidates: ['timelin'] }),
      ],
      undefined,
      'fix',
      /did you mean "timeline"/,
    ],
    [
      'a block over a hand-written function',
      [query('engagement', 'likeMetadata')],
      {
        'src/engagement/hooks/useLikeMetadata.ts':
          'export const useLikeMetadata = () => 1;',
      },
      'stop',
      /src\/engagement\/hooks\/useLikeMetadata.ts already has a hand-written `useLikeMetadata`/,
    ],
    [
      'a paged list on a write endpoint',
      [infiniteQuery('composer', 'createPost')],
      undefined,
      'fix',
      /is POST; a write uses the mutation block/,
    ],
    [
      'a paged list with no cursor in the query',
      [infiniteQuery('feed', 'feedNoQuery')],
      undefined,
      'fix',
      /needs a query schema \{ cursor: optional\(string\(\)\) \}/,
    ],
    [
      'a paged list with a page size from the client',
      [infiniteQuery('feed', 'feedWithLimit')],
      undefined,
      'stop',
      /query fields limit are not part of the paged list block/,
    ],
    [
      'a paged list with a hasMore flag',
      [infiniteQuery('feed', 'flaggedFeed')],
      undefined,
      'fix',
      /remove hasMore from the response schema; nextCursor null already means the last page/,
    ],
    [
      'a paged list without nextCursor',
      [infiniteQuery('feed', 'timelinePaged')],
      undefined,
      'fix',
      /required query schema/,
    ],
    [
      'a paged list whose item schema is not exported',
      [infiniteQuery('feed', 'inlineFeed')],
      undefined,
      'fix',
      /the items element must be a schema exported/,
    ],
    [
      'a plain query on a paged endpoint',
      [query('feed', 'feed')],
      undefined,
      'fix',
      /is a paged list .* pnpm gen infiniteQuery feed feed/,
    ],
    [
      '--sets on a paged list',
      [
        infiniteQuery('feed', 'feed'),
        mutation('feed', 'createPost', { sets: 'feed' }),
      ],
      undefined,
      'fix',
      /one response cannot replace it.*--invalidates feed/,
    ],
    [
      'a mock server without the generated handlers',
      engagement,
      { 'src/integrations/mockServer.ts': 'const handlers = [];' },
      'fix',
      /must spread generatedHandlers/,
    ],
  ])('%s', (_, blocks, files, kind, message) => {
    const result = refusal(blocks, files);

    expect(result.kind).toBe(kind);
    expect(result.message).toMatch(message);
  });

  it('says "not both" only when both refresh kinds are present', () => {
    expect(refusal([mutation('engagement', 'like', {})]).message).not.toContain(
      'not both',
    );
  });
});

describe('manifest', () => {
  it('replaces the flags of a block run again', () => {
    const first = upsertEntry(
      { blocks: [] },
      mutation('engagement', 'like', { invalidates: ['engagement'] }),
    );
    const second = upsertEntry(
      first,
      mutation('engagement', 'like', { sets: 'likeMetadata' }),
    );

    expect(second.blocks).toEqual([
      mutation('engagement', 'like', { sets: 'likeMetadata' }),
    ]);
  });

  it('refuses to remove a block it does not have, listing the ones it has', () => {
    expect(() =>
      removeEntry({ blocks: engagement }, 'engagement', 'unlike'),
    ).toThrow('generated: engagement like, engagement likeMetadata');
  });

  it.each([
    ['not JSON', '{', /not valid JSON/],
    ['no blocks list', '{}', /must be \{ "blocks"/],
    [
      'an unknown block',
      '{"blocks":[{"block":"x","slice":"a","endpoint":"b"}]}',
      /"block" must be "query", "infiniteQuery" or "mutation"/,
    ],
  ])('refuses %s', (_, text, message) => {
    expect(() => parseManifest(text)).toThrow(message);
  });
});

describe('describeEndpoint', () => {
  it('builds a fixture that passes the schema', () => {
    const tagSchema = z.object({
      name: z.string(),
      createdAt: z.iso.datetime(),
      kind: z.enum(['topic', 'user']),
      owner: z.nullable(z.string()),
      note: z.optional(z.string()),
    });
    const info = describeEndpoint(
      'tag',
      { tag: { method: 'GET', path: '/api/tags/:tagId', response: tagSchema } },
      [
        {
          name: 'tags',
          source: 'export type Tag = 1;',
          exports: { tagSchema },
        },
      ],
    );

    expect(info.params).toEqual(['tagId']);
    expect(tagSchema.safeParse(info.response?.fixture).success).toBe(true);
  });

  it('stops on a schema type it has no fixture default for', () => {
    const mapSchema = z.object({ counts: z.record(z.string(), z.number()) });

    expect(() =>
      describeEndpoint(
        'counts',
        { counts: { method: 'GET', path: '/api/counts', response: mapSchema } },
        [
          {
            name: 'counts',
            source: 'export type Map = 1;',
            exports: { mapSchema },
          },
        ],
      ),
    ).toThrow('no fixture default for schema type "record"');
  });
});
