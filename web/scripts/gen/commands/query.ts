import type { Command } from '../command.ts';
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

export const query: Command = {
  name: 'query',
  summary: 'Read one api response for a screen.',
  args: ['slice', 'endpoint'],
  flags: {},
  examples: ['pnpm gen query engagement likeMetadata'],
  useWhen:
    'a screen shows data from one GET endpoint (post detail, like count)',
  notFor: [
    'a list that loads more on scroll or with a button: use infiniteQuery',
    'any write (POST, PUT, PATCH, DELETE): use mutation',
  ],
  create: async ({ args }, project) => {
    const [slice, endpoint] = args as [string, string];
    const keys = `${sliceIdent(slice)}Keys`;
    const info = await project.endpoint(endpoint);
    if (info.method !== 'GET') {
      throw fix(
        `"${endpoint}" is ${info.method}; a write uses: pnpm gen mutation ${slice} ${endpoint} --sets <query> | --invalidates <slice>`,
      );
    }
    if (!info.response) {
      throw fix(
        `"${endpoint}" has no response schema in contract/src/endpoints.ts; add one first`,
      );
    }
    if (info.query?.cursor !== undefined) {
      throw fix(
        `"${endpoint}" is a paged list (its query has a cursor); use: pnpm gen infiniteQuery ${slice} ${endpoint}`,
      );
    }
    const fields = Object.keys(info.query ?? {});
    if (fields.length > 0) {
      throw stop(
        `"${endpoint}" takes query fields ${fields.join(', ')}; the query block sends no search params`,
      );
    }
    const Name = capitalize(endpoint);
    const params = info.params.join(', ');
    return {
      owner: `src/${slice}`,
      endpoint,
      files: [
        serviceFile(slice, `fetch${Name}`, info),
        keysFile(slice),
        {
          path: `src/${slice}/queries/${endpoint}Query.ts`,
          name: `${endpoint}Query`,
          content: `import { queryOptions } from '@tanstack/react-query';
import { fetch${Name} } from '../services/fetch${Name}';
import { ${keys} } from './${keys}';

export const ${endpoint}Query = (${signature(info.params)}) =>
  queryOptions({
    queryKey: [...${keys}.all(), '${endpoint}'${params ? `, ${params}` : ''}] as const,
    queryFn: () => fetch${Name}(${params}),
  });
`,
        },
        {
          path: `src/${slice}/hooks/use${Name}.ts`,
          name: `use${Name}`,
          content: `import { useQuery } from '@tanstack/react-query';
import { ${endpoint}Query } from '../queries/${endpoint}Query';

export const use${Name} = (${signature(info.params)}) => useQuery(${endpoint}Query(${params}));
`,
        },
        ...mockFiles(slice, info, project),
      ],
      next: [
        registerHandler(slice, endpoint),
        ...registerTexts(slice, project),
        `The screen needs another shape? Write a mapper toX in src/${slice}/queries/ and add select: toX in use${Name}. Example: src/engagement/hooks/useLikeState.ts.`,
      ],
    };
  },
};
