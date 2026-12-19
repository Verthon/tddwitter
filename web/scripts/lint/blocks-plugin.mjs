const keyName = (node) =>
  node.key?.type === 'Identifier' ? node.key.name : node.key?.value;

const propertyRule = (keys, message) => ({
  create: (context) => ({
    Property(node) {
      if (keys.includes(keyName(node))) {
        context.report({ node, message });
      }
    },
  }),
});

const generatedOnlyCalls = [
  'queryOptions',
  'infiniteQueryOptions',
  'mutationOptions',
  'apiFetch',
];
const generatedOnlyMethods = ['invalidateQueries', 'setQueryData'];

const generatedOnly = {
  create: (context) => ({
    CallExpression(node) {
      const { callee } = node;
      const name =
        callee.type === 'Identifier'
          ? callee.name
          : callee.type === 'MemberExpression' && !callee.computed
            ? callee.property.name
            : undefined;
      const restricted =
        (callee.type === 'Identifier' && generatedOnlyCalls.includes(name)) ||
        (callee.type === 'MemberExpression' &&
          generatedOnlyMethods.includes(name));
      if (restricted) {
        context.report({
          node,
          message: `Only generated files (*.gen.ts) call ${name}. Run pnpm gen to see the blocks; to change a generated block, run its command again with new flags. If no block fits, stop and ask the maintainer.`,
        });
      }
    },
  }),
};

export default {
  meta: { name: 'blocks' },
  rules: {
    'generated-only': generatedOnly,
    'no-local-retry': propertyRule(
      ['retry', 'retryDelay'],
      'Retry is one rule in src/api/queryClient.ts (building-blocks decision 3). Remove it here.',
    ),
    'no-hook-on-error': propertyRule(
      ['onError'],
      'Errors are handled once in the QueryClient and at the form (building-blocks decision 6). No onError in hooks.',
    ),
  },
};
