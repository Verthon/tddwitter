import type { Command } from '../command.ts';
import type { EndpointInfo } from '../contract.ts';
import { fix, stop } from '../errors.ts';
import {
  capitalize,
  keysFile,
  mockFiles,
  registerHandler,
  registerTexts,
  serviceFile,
  signature,
  sliceIdent,
} from '../templates.ts';

const pagedShape =
  'query schema { cursor: optional(string()) } and response schema { items: array(<item>Schema), nextCursor: nullable(string()) }; null means the last page';

const checkPaged = (info: EndpointInfo): void => {
  if (info.method !== 'GET') {
    throw fix(
      `"${info.name}" is ${info.method}; a write uses the mutation command`,
    );
  }
  if (info.query?.cursor !== 'optional string') {
    throw fix(
      `"${info.name}" needs a ${pagedShape}. Add it in contract/src. Not a paged list? Use the query command`,
    );
  }
  const extra = Object.keys(info.query).filter((key) => key !== 'cursor');
  if (extra.length > 0) {
    throw stop(
      `"${info.name}" has query fields ${extra.join(', ')}; a paged list sends only cursor (page size and filters are a new decision)`,
    );
  }
  const fields = info.response?.fields ?? {};
  if (
    Object.keys(fields).sort().join(',') !== 'items,nextCursor' ||
    fields.items !== 'array' ||
    fields.nextCursor !== 'nullable string'
  ) {
    throw fix(`"${info.name}" needs a ${pagedShape}`);
  }
  if (!info.response?.item) {
    throw fix(
      `the items element of "${info.name}" must be a schema exported from contract/src as <name>Schema with type <Name>`,
    );
  }
};

export const infiniteQuery: Command = {
  name: 'infiniteQuery',
  summary: 'Read a list that loads page by page (feed, replies).',
  args: ['slice', 'endpoint'],
  flags: {},
  examples: ['pnpm gen infiniteQuery timeline timeline'],
  useWhen:
    'a screen shows a list from one GET endpoint that returns a page and a cursor for the next one',
  notFor: [
    'page numbers, a page size chosen by the client, or filters',
    'a list that comes whole in one response: use query',
  ],
  create: async ({ args }, project) => {
    const [slice, endpoint] = args as [string, string];
    const keys = `${sliceIdent(slice)}Keys`;
    const info = await project.endpoint(endpoint);
    checkPaged(info);
    const Name = capitalize(endpoint);
    const params = info.params.join(', ');
    return {
      owner: `src/${slice}`,
      endpoint,
      files: [
        serviceFile(slice, `fetch${Name}`, info, {
          args: ['cursor: string | null'],
          options: ', query: cursor === null ? {} : { cursor }',
        }),
        keysFile(slice),
        {
          path: `src/${slice}/queries/${endpoint}Query.ts`,
          name: `${endpoint}Query`,
          content: `import { infiniteQueryOptions } from '@tanstack/react-query';
import { fetch${Name} } from '../services/fetch${Name}';
import { ${keys} } from './${keys}';

export const ${endpoint}Query = (${signature(info.params)}) =>
  infiniteQueryOptions({
    queryKey: [...${keys}.all(), '${endpoint}', 'infinite'${params ? `, ${params}` : ''}] as const,
    queryFn: ({ pageParam }) => fetch${Name}(${[...info.params, 'pageParam'].join(', ')}),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
    select: (data) => data.pages.flatMap((page) => page.items),
  });
`,
        },
        {
          path: `src/${slice}/hooks/use${Name}.ts`,
          name: `use${Name}`,
          content: `import { useInfiniteQuery } from '@tanstack/react-query';
import { ${endpoint}Query } from '../queries/${endpoint}Query';

export const use${Name} = (${signature(info.params)}) => useInfiniteQuery(${endpoint}Query(${params}));
`,
        },
        ...mockFiles(slice, info, project, info.response?.item),
      ],
      next: [
        registerHandler(slice, endpoint),
        ...registerTexts(slice, project),
        `In the component: const { data, fetchNextPage, hasNextPage, isFetchingNextPage } = use${Name}(${params}). data is the flat list of items.`,
        'Call fetchNextPage only from a user action, and only when hasNextPage && !isFetchingNextPage.',
      ],
    };
  },
};
