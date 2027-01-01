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

const splitsToken = (node) =>
  node.type === 'TemplateLiteral' &&
  node.quasis.some(({ value: { raw } }, index) => {
    if (raw === '') return false;
    const follows = index > 0 && !/^\s/.test(raw);
    const precedes = index < node.quasis.length - 1 && !/\s$/.test(raw);
    return follows || precedes;
  });

const textAttributes = [
  'alt',
  'aria-description',
  'aria-label',
  'aria-placeholder',
  'aria-roledescription',
  'aria-valuetext',
  'placeholder',
  'title',
];

const hasLetters = (value) =>
  typeof value === 'string' && /[A-Za-z]{2,}/.test(value);

const functionTypes = [
  'ArrowFunctionExpression',
  'FunctionDeclaration',
  'FunctionExpression',
];

const lateCalls = [
  'useMutation',
  'mutationOptions',
  'then',
  'catch',
  'finally',
  'setTimeout',
  'setInterval',
];

const parentsOf = (node) =>
  node.parent ? [node.parent, ...parentsOf(node.parent)] : [];

const calleeName = (node) =>
  node.type === 'CallExpression'
    ? nameOf(node.callee?.property ?? node.callee)
    : undefined;

const literalText =
  'UI text goes through i18n: add a key to the feature i18n/en.json.';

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
          contains(node.value, splitsToken)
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
        if (hasLetters(node.value)) {
          context.report({ node, message: literalText });
        }
      },
      JSXAttribute(node) {
        const value = node.value?.expression ?? node.value;
        if (
          textAttributes.includes(node.name?.name) &&
          hasLetters(value?.value)
        ) {
          context.report({ node, message: literalText });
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
    'no-error-message': rule((context) => {
      const report = (node) =>
        context.report({
          node,
          message:
            'No error text on the screen or in a condition. Use errorMessageKey or the status (docs/architecture/web/errors.md).',
        });
      const caught = [];
      const unwrap = (node) =>
        [
          'ParenthesizedExpression',
          'TSAsExpression',
          'TSNonNullExpression',
          'TSSatisfiesExpression',
        ].includes(node?.type)
          ? unwrap(node.expression)
          : node;
      const isError = (node) => {
        const target = unwrap(node);
        return (
          /error$/i.test(nameOf(target?.property ?? target) ?? '') ||
          (target?.type === 'Identifier' && caught.includes(target.name))
        );
      };
      const readsMessage = (pattern) =>
        pattern?.type === 'ObjectPattern' &&
        pattern.properties.some((p) => nameOf(p.key) === 'message');

      return {
        CatchClause(node) {
          caught.push(node.param?.name);
          if (readsMessage(node.param)) {
            report(node.param);
          }
        },
        'CatchClause:exit'() {
          caught.pop();
        },
        MemberExpression(node) {
          if (nameOf(node.property) === 'message' && isError(node.object)) {
            report(node);
          }
        },
        VariableDeclarator(node) {
          if (readsMessage(node.id) && isError(node.init)) {
            report(node);
          }
        },
      };
    }),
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
              'No onError here. Show the failure in the component, as docs/architecture/web/errors.md says.',
          });
        }
      },
    })),
    'no-late-navigate': rule((context) => {
      const navigators = new Set();
      const awaited = new Set();

      return {
        VariableDeclarator(node) {
          if (
            node.id.type === 'Identifier' &&
            node.init?.type === 'CallExpression' &&
            calleeName(node.init) === 'useNavigate'
          ) {
            navigators.add(node.id.name);
          }
        },
        'AwaitExpression:exit'(node) {
          awaited.add(
            parentsOf(node).find(({ type }) => functionTypes.includes(type)),
          );
        },
        CallExpression(node) {
          if (!navigators.has(nameOf(node.callee))) return;
          const parents = parentsOf(node);
          const mutateCall = parents.findIndex(
            (parent) => calleeName(parent) === 'mutate',
          );
          const scope =
            mutateCall === -1 ? parents : parents.slice(0, mutateCall);
          if (
            scope.some(
              (parent) =>
                awaited.has(parent) || lateCalls.includes(calleeName(parent)),
            )
          ) {
            context.report({
              node,
              message:
                'The person may have opened another page by now. Redirect in the mutate call (docs/architecture/web/data-layer.md).',
            });
          }
        },
      };
    }),
  },
};
