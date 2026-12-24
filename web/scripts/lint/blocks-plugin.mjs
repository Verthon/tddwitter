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

export default {
  meta: { name: 'blocks' },
  rules: {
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
