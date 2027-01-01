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
      'Retry is one rule in src/api/queryClient.ts (docs/architecture/web/data-layer.md). Remove it here.',
    ),
    'no-local-network-mode': propertyRule(
      ['networkMode'],
      'networkMode is one default in src/api/queryClient.ts (docs/architecture/web/data-layer.md). Remove it here.',
    ),
    'no-hook-on-error': propertyRule(
      ['onError'],
      'No onError in hooks. Show the failure in the component, as docs/architecture/web/errors.md says.',
    ),
  },
};
