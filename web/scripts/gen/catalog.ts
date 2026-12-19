export type BlockInfo = {
  name: 'query' | 'infiniteQuery' | 'mutation';
  summary: string;
  examples: string[];
  useWhen: string;
  notFor: string[];
  flags: string[];
  rule: string;
  writes: string;
};

export const catalog: BlockInfo[] = [
  {
    name: 'query',
    summary: 'Read one api response for a screen.',
    examples: ['pnpm gen query engagement likeMetadata'],
    useWhen:
      'a screen shows data from one GET endpoint (post detail, like count)',
    notFor: [
      'lists that load more on scroll or with a button: use infiniteQuery',
      'data that updates live (polling, websocket)',
      'any write (POST, PUT, PATCH, DELETE): use mutation',
    ],
    flags: [],
    rule: 'one ofetch instance, retry and staleTime set once in the QueryClient, keys inside the slice queries object (building-blocks decisions 1-3, 5)',
    writes:
      'fetch<Name> in <slice>Service.gen.ts, <slice>Queries.<name> in <slice>Queries.gen.ts, use<Name> in <slice>Hooks.gen.ts, build<Type> in src/integrations/mocks/<contract module>Builders.gen.ts, a happy-path handler in src/integrations/mocks/generatedHandlers.gen.ts',
  },
  {
    name: 'infiniteQuery',
    summary: 'Read a list that loads page by page (feed, replies).',
    examples: ['pnpm gen infiniteQuery timeline timeline'],
    useWhen:
      'a screen shows a list from one GET endpoint that returns one page and a cursor for the next',
    notFor: [
      'page numbers, page size chosen by the client, or filters in the query',
      'loading earlier pages (previous cursor)',
      'adding a new item to the list without a refetch',
    ],
    flags: [],
    rule: 'one paged shape for every list: query { cursor?: string }, response { items, nextCursor: string | null }; retry and staleTime set once in the QueryClient (building-blocks decisions 1-3, 5)',
    writes:
      'fetch<Name> in <slice>Service.gen.ts, <slice>Queries.<name> with infiniteQueryOptions in <slice>Queries.gen.ts, use<Name> in <slice>Hooks.gen.ts, build<Page> and build<Item> in src/integrations/mocks/<contract module>Builders.gen.ts, a one-page handler in generatedHandlers.gen.ts',
  },
  {
    name: 'mutation',
    summary: 'Send one write to the api and refresh the data it changes.',
    examples: [
      'pnpm gen mutation engagement like --sets likeMetadata',
      'pnpm gen mutation composer createPost --invalidates timeline',
    ],
    useWhen:
      'a user action calls one POST, PUT, PATCH or DELETE endpoint (like, create post)',
    notFor: [
      'showing the change before the server confirms it (optimistic update)',
      'several requests in one action',
      'file uploads',
    ],
    flags: [
      '--sets <query>  the response is the complete new state of <query>, a query generated in the same slice with the same contract schema; it is written into that cache',
      '--invalidates <slice>  refetch every generated query of <slice> (repeat for more slices); another slice is reached through its public/',
      'pass exactly one kind; every mutation refreshes the data it changes (decision 4)',
    ],
    rule: 'building-blocks decisions 2 and 4',
    writes:
      '<name> in <slice>Service.gen.ts, <slice>Mutations.<name> in <slice>Queries.gen.ts, use<Name> with onSuccess in <slice>Hooks.gen.ts, a happy-path handler in generatedHandlers.gen.ts, and src/<slice>/public/<slice>Queries.gen.ts for an invalidated slice',
  },
];

const rules = [
  'Files ending in .gen.ts are written only by pnpm gen. Never edit them; web/gen.json records every block and its flags. To change a block, run its command again with the new flags.',
  'Custom behaviour goes in hand files next to them: a select mapper toX in src/<slice>/queries/<x>.ts and a hook that calls useQuery({ ...<slice>Queries.<name>(id), select: toX }) (example: src/engagement/hooks/useLikeState.ts), or store-backed handlers in src/<slice>/mocks/<slice>Handlers.ts (example: src/engagement/mocks/engagementHandlers.ts), registered in mockServer before ...generatedHandlers; the first matching handler wins.',
  'Side effects after a write that are not cache (navigate, close a dialog) go at the call: mutate(body, { onSuccess }) in the component, never in a hand hook around the generated one.',
  'Before running: the endpoint must exist in contract/src/endpoints.ts, each of its schemas exported from contract/src as <name>Schema with type <Name>. Names follow the schema, not the endpoint: like and likeMetadata share likeMetadataSchema.',
  'Refusals: "fix:" (exit 1) means change the command or the contract and run again. "stop:" (exit 2) means no block fits: change nothing by hand in these files and tell the maintainer the printed line.',
];

const formatBlock = (block: BlockInfo): string[] => [
  `${block.name}: ${block.summary}`,
  ...block.examples.map((example) => `  example:  ${example}`),
  `  use when: ${block.useWhen}`,
  `  not for:  ${block.notFor.join('; ')}`,
  ...block.flags.map((flag) => `  flag:     ${flag}`),
  `  why:      ${block.rule}`,
  `  writes:   ${block.writes}`,
];

export const formatCatalog = (): string =>
  [
    'Building blocks. Use one; if none fits, stop and ask the maintainer: a missing block is a team decision.',
    '',
    ...catalog.flatMap((block) => [...formatBlock(block), '']),
    'Other commands:',
    '  pnpm gen remove <slice> <endpoint>  delete a block and its generated code',
    '  pnpm gen sync  rewrite every .gen.ts file from web/gen.json',
    '  pnpm gen check  fail if any .gen.ts file differs from web/gen.json (part of pnpm check)',
    '  --dry-run  list the files without writing them',
    '',
    ...rules,
  ].join('\n');

export const formatBlockHelp = (name: BlockInfo['name']): string => {
  const block = catalog.find((item) => item.name === name) as BlockInfo;
  return [...formatBlock(block), '', ...rules].join('\n');
};
