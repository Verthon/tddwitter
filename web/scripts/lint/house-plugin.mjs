const nameOf = (node) =>
  node?.type === 'Identifier' ? node.name : node?.value;

const rule = (create) => ({ create });

const contains = (node, test, seen = new Set()) => {
  if (!node || typeof node !== 'object' || seen.has(node)) return false;
  seen.add(node);
  if (test(node)) return true;
  return Object.entries(node).some(
    ([key, value]) =>
      key !== 'parent' &&
      (Array.isArray(value)
        ? value.some((item) => contains(item, test, seen))
        : contains(value, test, seen)),
  );
};

export default {
  meta: { name: 'house' },
  rules: {
    'no-class-name-prop': rule((context) => ({
      TSPropertySignature(node) {
        if (nameOf(node.key) === 'className') {
          context.report({
            node,
            message:
              'Components take no className prop. Add a named variant prop and map it to complete Tailwind classes.',
          });
        }
      },
    })),
    'no-class-name-interpolation': rule((context) => ({
      JSXAttribute(node) {
        if (
          node.name?.name === 'className' &&
          contains(
            node.value,
            (n) =>
              n.type === 'TemplateElement' &&
              (n.value?.raw ?? '').endsWith('-'),
          )
        ) {
          context.report({
            node,
            message:
              'Tailwind cannot see built class names. Map the prop to complete class literals.',
          });
        }
      },
    })),
    'no-react-fc': rule((context) => ({
      TSTypeReference(node) {
        const name = node.typeName?.right?.name ?? node.typeName?.name;
        if (['FC', 'FunctionComponent'].includes(name)) {
          context.report({
            node,
            message: 'No React.FC. Type the props parameter directly.',
          });
        }
      },
    })),
    'no-window-fetch': rule((context) => ({
      MemberExpression(node) {
        if (
          ['window', 'globalThis', 'self'].includes(nameOf(node.object)) &&
          nameOf(node.property) === 'fetch'
        ) {
          context.report({
            node,
            message: 'Call the api through apiFetch from src/api/apiFetch.',
          });
        }
      },
    })),
    'no-literal-text': rule((context) => ({
      JSXText(node) {
        if (/[A-Za-z]{2,}/.test(node.value)) {
          context.report({
            node,
            message:
              'UI text goes through i18n: add a key to the feature i18n/en.json.',
          });
        }
      },
    })),
    'no-fetch-in-effect': rule((context) => ({
      CallExpression(node) {
        if (
          nameOf(node.callee) === 'useEffect' &&
          contains(
            node.arguments,
            (n) =>
              n.type === 'CallExpression' &&
              /^(?:apiFetch|fetch(?!NextPage|PreviousPage)[A-Z]\w*)$/.test(
                nameOf(n.callee) ?? '',
              ),
          )
        ) {
          context.report({
            node,
            message:
              'No fetching in useEffect. Run pnpm gen for a query block.',
          });
        }
      },
    })),
    'no-inline-on-error': rule((context) => ({
      CallExpression(node) {
        if (
          ['useMutation', 'useQuery'].includes(nameOf(node.callee)) &&
          contains(
            node.arguments,
            (n) => n.type === 'Property' && nameOf(n.key) === 'onError',
          )
        ) {
          context.report({
            node,
            message:
              'Errors are handled once in the QueryClient and at the form. No onError here.',
          });
        }
      },
    })),
  },
};
