export type BlockInfo = {
  name: string;
  summary: string;
  useWhen: string;
  notFor: string[];
  rule: string;
  writes: string;
  run: string;
};

export const catalog: BlockInfo[] = [
  {
    name: 'query',
    summary: 'Read one api response for a screen.',
    useWhen:
      'a screen shows data from one GET endpoint (post detail, like count)',
    notFor: [
      'lists that load more on scroll (infinite query)',
      'data that updates live (polling, websocket)',
      'showing a change before the server confirms it (optimistic update)',
      'any write (POST, PUT, PATCH, DELETE)',
    ],
    rule: 'one ofetch instance, retry and staleTime set once in the QueryClient, keys inside the slice queries object (building-blocks decisions 1-3, 5)',
    writes:
      'service function, queries entry, hook, MSW handler and builder; registers a new handlers file in mockServer',
    run: 'pnpm gen query <slice> <endpoint>',
  },
];

export const formatCatalog = (): string =>
  [
    'Building blocks. Use one; if none fits, stop and ask the maintainer: a missing block is a team decision.',
    '',
    ...catalog.flatMap((block) => [
      `${block.name}: ${block.summary}`,
      `  use when: ${block.useWhen}`,
      `  not for:  ${block.notFor.join('; ')}`,
      `  why:      ${block.rule}`,
      `  writes:   ${block.writes}`,
      `  run:      ${block.run}`,
      '',
    ]),
    'Before running: the endpoint must exist in contract/src/endpoints.ts with a response schema.',
    'Add --dry-run to list the files without writing them.',
  ].join('\n');
