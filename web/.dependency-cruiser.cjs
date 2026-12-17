const contract = '^(node_modules/@tddwitter/contract|\\.\\./contract)/';
const notSlice = 'api|core|i18n|integrations|routing|test|types|ui';
const slice = `^src/(?!(?:${notSlice})/)([^/]+)/`;

module.exports = {
  forbidden: [
    {
      name: 'contract-only-in-data-layer',
      comment:
        'Type flow rules 1 and 4: only services, queries, mocks and tests touch @tddwitter/contract. Components and src/ui use the FE model or their own props. See .agents/skills/type-flow.',
      severity: 'error',
      from: {
        path: '^src/',
        pathNot: [
          '/services/',
          '/queries/',
          '/mocks/',
          '/__tests__/',
          '\\.spec\\.tsx?$',
          '^src/test/',
          '^src/integrations/mock(Endpoint|Server)\\.ts$',
        ],
      },
      to: { path: contract },
    },
    {
      name: 'ui-not-to-slices',
      comment:
        'Type flow rule 4: shared UI in src/ui declares its own props and does not import slice code.',
      severity: 'error',
      from: { path: '^src/ui/' },
      to: { path: slice },
    },
    {
      name: 'core-not-to-slices',
      comment:
        'src/core is the platform layer: every slice may import it, it imports no slice (Khononov: coupling to low-volatility shared code is acceptable; the dependency points one way).',
      severity: 'error',
      from: { path: '^src/core/' },
      to: { path: slice },
    },
    {
      name: 'slice-through-public',
      comment:
        'A slice imports another slice only through <slice>/public/ (docs/tasks/building-blocks-generator.md, decision 2).',
      severity: 'error',
      from: { path: slice },
      to: {
        path: slice,
        pathNot: ['^src/$1/', '^src/[^/]+/public/'],
      },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    includeOnly: ['^src/', contract],
    parser: 'swc',
    tsConfig: { fileName: 'tsconfig.json' },
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'default'],
    },
  },
};
