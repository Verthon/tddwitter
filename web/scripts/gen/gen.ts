import { spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { registerHooks } from 'node:module';
import { tmpdir } from 'node:os';
import { basename, dirname, join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { formatBlockHelp, formatCatalog } from './catalog.ts';
import { type ContractModule, describeEndpoint } from './contract.ts';
import { GenError, choices, fix } from './errors.ts';
import {
  type Entry,
  type Manifest,
  manifestPath,
  parseManifest,
  removeEntry,
  serializeManifest,
  upsertEntry,
} from './manifest.ts';
import { type Source, render } from './render.ts';

const webRoot = fileURLToPath(new URL('../..', import.meta.url));
const contractSrc = join(webRoot, '..', 'contract', 'src');

registerHooks({
  resolve(specifier, context, next) {
    try {
      return next(specifier, context);
    } catch (error) {
      if (specifier.startsWith('.') && specifier.endsWith('.js')) {
        return next(`${specifier.slice(0, -3)}.ts`, context);
      }
      throw error;
    }
  },
});

const loadContract = async () => {
  const modules: ContractModule[] = [];
  for (const file of readdirSync(contractSrc)
    .filter((name) => name.endsWith('.ts'))
    .sort()) {
    const path = join(contractSrc, file);
    modules.push({
      name: basename(file, '.ts'),
      source: readFileSync(path, 'utf8'),
      exports: await import(pathToFileURL(path).href),
    });
  }
  const endpoints = modules.find((module) => module.name === 'endpoints')
    ?.exports.endpoints as never;
  return (name: string) => describeEndpoint(name, endpoints, modules);
};

const listFiles = (dir: string): string[] =>
  existsSync(dir)
    ? readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const path = join(dir, entry.name);
        return entry.isDirectory() ? listFiles(path) : [path];
      })
    : [];

const fileSource = (root: string): Source => ({
  read: (path) => {
    const full = join(root, path);
    return existsSync(full) ? readFileSync(full, 'utf8') : undefined;
  },
  list: (dir) => listFiles(join(root, dir)).map((file) => relative(root, file)),
});

const format = (files: Map<string, string>): Map<string, string> => {
  const temp = mkdtempSync(join(tmpdir(), 'gen-format-'));
  try {
    for (const [path, content] of files) {
      mkdirSync(dirname(join(temp, path)), { recursive: true });
      writeFileSync(join(temp, path), content);
    }
    const result = spawnSync(
      join(webRoot, 'node_modules', '.bin', 'oxfmt'),
      [
        '-c',
        join(webRoot, '.oxfmtrc.json'),
        ...[...files.keys()].map((path) => join(temp, path)),
      ],
      { encoding: 'utf8' },
    );
    if (result.status !== 0) {
      throw new Error(`oxfmt failed:\n${result.stdout}${result.stderr}`);
    }
    return new Map(
      [...files.keys()].map((path) => [
        path,
        readFileSync(join(temp, path), 'utf8'),
      ]),
    );
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
};

type Change = { path: string; action: 'create' | 'update' | 'delete' };

const plan = (
  manifest: Manifest,
  describe: (name: string) => ReturnType<typeof describeEndpoint>,
  source: Source,
) => {
  const rendered = render(manifest, describe, source);
  rendered.set(manifestPath, serializeManifest(manifest));
  const files = format(rendered);
  const changes: Change[] = [];
  for (const [path, content] of files) {
    const current = source.read(path);
    if (current === undefined) changes.push({ path, action: 'create' });
    else if (current !== content) changes.push({ path, action: 'update' });
  }
  for (const path of source.list('src')) {
    if (path.endsWith('.gen.ts') && !files.has(path)) {
      changes.push({ path, action: 'delete' });
    }
  }
  if (manifest.blocks.length === 0 && source.read(manifestPath) === undefined) {
    return { files, changes: changes.filter((c) => c.path !== manifestPath) };
  }
  changes.sort((a, b) => a.path.localeCompare(b.path));
  return { files, changes };
};

const apply = (root: string, files: Map<string, string>, changes: Change[]) => {
  for (const change of changes) {
    const full = join(root, change.path);
    if (change.action === 'delete') {
      rmSync(full);
      continue;
    }
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, files.get(change.path) as string);
  }
};

const summary = (changes: Change[], dryRun: boolean): string => {
  if (changes.length === 0) return 'nothing to change';
  const count = (action: Change['action']) =>
    changes.filter((change) => change.action === action).length;
  return `${dryRun ? 'dry run, would write' : 'wrote'}: ${count('create')} created, ${count('update')} updated, ${count('delete')} deleted`;
};

const nextSteps = (
  entry: Entry,
  describe: (name: string) => { params: string[]; request?: unknown },
) => {
  const info = describe(entry.endpoint);
  const Name = entry.endpoint.charAt(0).toUpperCase() + entry.endpoint.slice(1);
  const ident = entry.slice.split('/').at(-1) as string;
  const params = info.params.join(', ');
  const failure = `- Failure cases in a test: worker.use(mockEndpoint(endpoints.${entry.endpoint}, ({ error }) => error(404, '...'))).`;
  const paged = [
    `- In the component: const { data, fetchNextPage, hasNextPage, isFetchingNextPage } = use${Name}(${params}); import it from src/${entry.slice}/hooks/${ident}Hooks.gen. data.pages holds one response per page.`,
    `- The screen needs one flat list: put a select mapper toX = (data: InfiniteData<Page, string | null>) => data.pages.flatMap((page) => page.items) in src/${entry.slice}/queries/, and a hand hook with useInfiniteQuery({ ...${ident}Queries.${entry.endpoint}(${params}), select: toX }).`,
    '- Call fetchNextPage only from a user action (button, scroll into view) and only when hasNextPage && !isFetchingNextPage.',
    `- A mock that pages through a list: write a handler in src/${entry.slice}/mocks/${ident}Handlers.ts that reads new URL(request.url).searchParams.get('cursor') and returns nextCursor null on the last page; register it in mockServer before ...generatedHandlers.`,
  ];
  const lines =
    entry.block === 'infiniteQuery'
      ? paged
      : entry.block === 'query'
        ? [
            `- In the component: const { data } = use${Name}(${params}); import it from src/${entry.slice}/hooks/${ident}Hooks.gen.`,
            `- Screen needs another shape: put a select mapper toX in src/${entry.slice}/queries/, and a hand hook with useQuery({ ...${ident}Queries.${entry.endpoint}(${params}), select: toX }); the component's type is ReturnType<typeof toX>. Example: src/engagement/hooks/useLikeState.ts.`,
          ]
        : [
            `- In the component: const { mutate, isPending } = use${Name}(${params}); call mutate(${info.request ? 'body' : ''}). Import it from src/${entry.slice}/hooks/${ident}Hooks.gen.`,
            `- Something else must happen after success (navigate, close a dialog, reset a form): pass it at the call, mutate(${info.request ? 'body, ' : 'undefined, '}{ onSuccess: () => ... }). The hook's own onSuccess refreshes the cache and stays generated.`,
            `- A mock that must remember the change (toggle, list grows): write store-backed handlers in src/${entry.slice}/mocks/${ident}Handlers.ts with createMockStore() and register them in mockServer before ...generatedHandlers. Example: src/engagement/mocks/engagementHandlers.ts.`,
          ];
  return ['', 'Next:', ...lines, failure, '- Run pnpm check.'].join('\n');
};

const valueFlags = ['--root', '--sets', '--invalidates'];
const booleanFlags = ['--dry-run', '--help'];
const blocks = ['query', 'infiniteQuery', 'mutation'] as const;
const commands = [...blocks, 'remove', 'sync', 'check'];

const run = async (argv: string[]): Promise<void> => {
  for (const [index, arg] of argv.entries()) {
    if (!arg.startsWith('--')) continue;
    if (!valueFlags.includes(arg) && !booleanFlags.includes(arg)) {
      throw fix(
        `unknown flag ${arg} (${choices(arg, [...valueFlags.filter((flag) => flag !== '--root'), ...booleanFlags])})`,
      );
    }
    if (valueFlags.includes(arg)) {
      const value = argv[index + 1];
      if (value === undefined || value.startsWith('--')) {
        throw fix(
          `${arg} needs a value, e.g. ${arg === '--sets' ? '--sets likeMetadata' : arg === '--invalidates' ? '--invalidates timeline' : '--root <dir>'}`,
        );
      }
    }
  }
  const flagValues = (flag: string) =>
    argv.flatMap((arg, index) =>
      arg === flag ? [argv[index + 1] as string] : [],
    );
  const dryRun = argv.includes('--dry-run');
  const root = flagValues('--root')[0] ?? webRoot;
  const positional = argv.filter(
    (arg, index) =>
      !arg.startsWith('--') && !valueFlags.includes(argv[index - 1] ?? ''),
  );
  const [command, slice, endpoint, ...rest] = positional;

  if (!command) {
    console.log(formatCatalog());
    return;
  }
  if (!commands.includes(command)) {
    throw fix(
      `unknown command "${command}" (${choices(command, commands)}). Run pnpm gen to list the blocks.`,
    );
  }
  const block = blocks.find((name) => name === command);
  if (block && (argv.includes('--help') || !slice)) {
    console.log(formatBlockHelp(block));
    return;
  }

  const sets = flagValues('--sets');
  const invalidates = flagValues('--invalidates');
  if (command !== 'mutation' && sets.length + invalidates.length > 0) {
    throw fix(
      `--sets and --invalidates belong to the mutation block, not to ${command}`,
    );
  }
  if (sets.length > 1) {
    throw fix('pass one --sets <query>; the response fills one query');
  }
  const needsTarget = block !== undefined || command === 'remove';
  if (needsTarget && (!endpoint || rest.length > 0)) {
    throw fix(
      command === 'remove'
        ? 'usage: pnpm gen remove <slice> <endpoint>'
        : `usage: pnpm gen ${command} <slice> <endpoint>${command === 'mutation' ? ' (--sets <query> | --invalidates <slice>)' : ''}`,
    );
  }
  if (!needsTarget && positional.length > 1) {
    throw fix(`usage: pnpm gen ${command}`);
  }

  const source = fileSource(root);
  const describe = await loadContract();
  let manifest = parseManifest(source.read(manifestPath));
  let entry: Entry | undefined;
  if (command === 'query' || command === 'infiniteQuery') {
    entry = {
      block: command,
      slice: slice as string,
      endpoint: endpoint as string,
    };
  } else if (command === 'mutation') {
    entry = {
      block: 'mutation',
      slice: slice as string,
      endpoint: endpoint as string,
      ...(sets[0] === undefined ? {} : { sets: sets[0] }),
      ...(invalidates.length === 0
        ? {}
        : { invalidates: [...new Set(invalidates)].sort() }),
    };
  }
  const previous = entry
    ? manifest.blocks.find(
        (block) =>
          block.slice === entry.slice && block.endpoint === entry.endpoint,
      )
    : undefined;
  const refreshChanged =
    previous !== undefined &&
    JSON.stringify(previous) !== JSON.stringify(entry);
  if (entry) manifest = upsertEntry(manifest, entry);
  if (command === 'remove') {
    manifest = removeEntry(manifest, slice as string, endpoint as string);
  }

  const { files, changes } = plan(manifest, describe, source);

  if (command === 'check') {
    if (changes.length === 0) {
      console.log('gen check: every .gen.ts file matches web/gen.json');
      return;
    }
    throw fix(
      `generated files differ from web/gen.json:\n${changes
        .map(
          (change) =>
            `  ${change.action === 'create' ? 'missing' : change.action === 'delete' ? 'not in gen.json' : 'changed'}: web/${change.path}`,
        )
        .join(
          '\n',
        )}\nA .gen.ts file was edited by hand, or gen.json was changed without pnpm gen. Undo the hand edit and put custom code in a hand file next to it, then run pnpm gen sync.`,
    );
  }

  for (const change of changes) {
    console.log(`${change.action} web/${change.path}`);
  }
  if (!dryRun) apply(root, files, changes);
  if (entry) console.log(nextSteps(entry, describe));
  if (refreshChanged) {
    console.log(
      '- The block existed with other flags. Tests that relied on the old refresh (for example a like test that only mocks the POST body) must now mock the data the new refresh reads.',
    );
  }
  console.log(summary(changes, dryRun));
};

const argv = process.argv.slice(2);
try {
  await run(argv);
} catch (error) {
  if (error instanceof GenError) {
    console.error(`${error.kind}: ${error.message}`);
    if (error.kind === 'stop') {
      console.error(
        `Tell the maintainer: "pnpm gen ${argv.filter((arg, index) => arg !== '--root' && argv[index - 1] !== '--root').join(' ')}" stopped: ${error.message}`,
      );
    }
    process.exit(error.kind === 'stop' ? 2 : 1);
  }
  throw error;
}
