import type { Command, Project } from '../command.ts';
import type { EndpointInfo } from '../contract.ts';
import { choices, fix, stop } from '../errors.ts';
import {
  capitalize,
  keysFile,
  mockFiles,
  publicKeysFile,
  registerHandler,
  registerTexts,
  serviceFile,
  signature,
  sliceIdent,
  typeImport,
} from '../templates.ts';

const checkSets = async (
  slice: string,
  info: EndpointInfo,
  target: string,
  project: Project,
): Promise<EndpointInfo> => {
  const held = await project.endpoint(target);
  if (held.query?.cursor !== undefined) {
    throw fix(
      `--sets ${target}: a paged list holds many pages, so one response cannot replace it. Refetch instead: --invalidates ${slice}`,
    );
  }
  if (!project.has(`src/${slice}/queries/${target}Query.ts`)) {
    throw fix(
      `--sets ${target}: src/${slice}/queries/${target}Query.ts does not exist. Create it first: pnpm gen query ${slice} ${target}`,
    );
  }
  if (
    !info.response ||
    info.response.module !== held.response?.module ||
    info.response.typeName !== held.response.typeName
  ) {
    throw fix(
      `--sets ${target}: "${info.name}" returns ${info.response?.typeName ?? 'nothing'}, "${target}" holds ${held.response?.typeName}. The response is not the complete new state, so refetch instead: --invalidates ${slice}`,
    );
  }
  const missing = held.params.filter((param) => !info.params.includes(param));
  if (missing.length > 0) {
    throw stop(
      `--sets ${target}: "${info.name}" has no path param ${missing.join(', ')}, so it cannot build the key of "${target}"`,
    );
  }
  return held;
};

const checkInvalidates = (target: string, project: Project): void => {
  const valid = project.slicesWithKeys();
  if (valid.includes(target)) return;
  throw fix(
    `--invalidates ${target}: src/${target}/queries/${sliceIdent(target)}Keys.ts does not exist (${choices(target, valid)}). The slice needs a query first: pnpm gen query ${target} <endpoint>`,
  );
};

export const mutation: Command = {
  name: 'mutation',
  summary: 'Send one write to the api and refresh the data it changes.',
  args: ['slice', 'endpoint'],
  flags: {
    sets: {
      value: 'query',
      help: 'the response is the complete new state of <query> in the same slice; it is written into that cache',
    },
    invalidates: {
      value: 'slice',
      help: 'refetch every query of <slice>; repeat it for more slices',
    },
  },
  examples: [
    'pnpm gen mutation engagement like --sets likeMetadata',
    'pnpm gen mutation composer createPost --invalidates timeline',
  ],
  useWhen:
    'a user action calls one POST, PUT, PATCH or DELETE endpoint (like, create post)',
  notFor: ['several requests in one action', 'file uploads'],
  create: async ({ args, flags }, project) => {
    const [slice, endpoint] = args as [string, string];
    const ident = sliceIdent(slice);
    const info = await project.endpoint(endpoint);
    if (info.method === 'GET') {
      throw fix(
        `"${endpoint}" is GET; a read uses: pnpm gen ${info.query?.cursor === undefined ? 'query' : 'infiniteQuery'} ${slice} ${endpoint}`,
      );
    }
    const sets = flags.sets ?? [];
    const invalidates = [...new Set(flags.invalidates ?? [])].sort();
    if (sets.length + invalidates.length === 0) {
      throw fix(
        `a mutation refreshes the data it changes. Add --sets <query> when the response is the complete new state of that query, else --invalidates <slice>. Example: ${mutation.examples[1]}`,
      );
    }
    if (sets.length > 1 || (sets.length > 0 && invalidates.length > 0)) {
      throw fix('pass one --sets, or one or more --invalidates, not both');
    }
    const held = sets[0]
      ? await checkSets(slice, info, sets[0], project)
      : undefined;
    for (const target of invalidates) checkInvalidates(target, project);

    const Name = capitalize(endpoint);
    const params = info.params.join(', ');
    const others = invalidates.filter((target) => target !== slice);
    const keyNames = invalidates.map((target) => `${sliceIdent(target)}Keys`);
    const refetches = keyNames.map(
      (name) => `queryClient.invalidateQueries({ queryKey: ${name}.all() })`,
    );
    const onSuccess = held
      ? `(data) => queryClient.setQueryData(${held.name}Query(${held.params.join(', ')}).queryKey, data)`
      : refetches.length === 1
        ? `() => ${refetches[0]}`
        : `() => Promise.all([${refetches.join(', ')}])`;
    const imports = [
      ...others.map(
        (target) =>
          `import { ${sliceIdent(target)}Keys } from 'src/${target}/public/${sliceIdent(target)}Keys';`,
      ),
      `import { ${endpoint}Mutation } from '../queries/${endpoint}Mutation';`,
      ...(invalidates.includes(slice)
        ? [`import { ${ident}Keys } from '../queries/${ident}Keys';`]
        : []),
      ...(held
        ? [`import { ${held.name}Query } from '../queries/${held.name}Query';`]
        : []),
    ];
    const callArgs = [...info.params, ...(info.request ? ['body'] : [])];
    return {
      owner: `src/${slice}`,
      endpoint,
      files: [
        serviceFile(slice, endpoint, info),
        ...(invalidates.includes(slice) ? [keysFile(slice)] : []),
        ...others.map(publicKeysFile),
        {
          path: `src/${slice}/queries/${endpoint}Mutation.ts`,
          name: `${endpoint}Mutation`,
          content: `import { mutationOptions } from '@tanstack/react-query';
${info.request ? typeImport(info.request) : ''}import { ${endpoint} } from '../services/${endpoint}';

export const ${endpoint}Mutation = (${signature(info.params)}) =>
  mutationOptions({
    mutationFn: (${info.request ? `body: ${info.request.typeName}` : ''}) => ${endpoint}(${callArgs.join(', ')}),
  });
`,
        },
        {
          path: `src/${slice}/hooks/use${Name}.ts`,
          name: `use${Name}`,
          content: `import { useMutation, useQueryClient } from '@tanstack/react-query';
${imports.join('\n')}

export const use${Name} = (${signature(info.params)}) => {
  const queryClient = useQueryClient();

  return useMutation({
    ...${endpoint}Mutation(${params}),
    onSuccess: ${onSuccess},
  });
};
`,
        },
        ...mockFiles(slice, info, project),
      ],
      next: [
        registerHandler(slice, endpoint),
        ...registerTexts(slice, project),
        `In the component: const { mutate, isPending } = use${Name}(${params}). For what happens after success (navigate, close a dialog), pass it at the call: mutate(${info.request ? 'body' : 'undefined'}, { onSuccess: () => ... }).`,
        `The mock must remember the change (a toggle, a list that grows)? Edit src/${slice}/mocks/${endpoint}Handler.ts and keep state with createMockStore(). Example: src/engagement/mocks/likeStore.ts.`,
      ],
    };
  },
};
