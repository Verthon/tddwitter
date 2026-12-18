import { spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from 'node:fs';
import { registerHooks } from 'node:module';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { planQuery } from './blocks/query.ts';
import { formatCatalog } from './catalog.ts';
import { type ContractModule, describeEndpoint } from './contract.ts';
import { GenError } from './edit.ts';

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
    ?.exports.endpoints;
  return { modules, endpoints: endpoints as never };
};

const run = async (argv: string[]) => {
  const dryRun = argv.includes('--dry-run');
  const rootIndex = argv.indexOf('--root');
  const root = rootIndex >= 0 ? (argv[rootIndex + 1] as string) : webRoot;
  const positional = argv.filter(
    (arg, index) => !arg.startsWith('--') && argv[index - 1] !== '--root',
  );
  const [block, slice, endpointName, ...rest] = positional;

  if (!block) {
    console.log(formatCatalog());
    return;
  }
  if (block !== 'query') {
    throw new GenError(
      `unknown block "${block}". Run \`pnpm gen\` to list blocks.`,
    );
  }
  if (!slice || !endpointName || rest.length > 0) {
    throw new GenError('usage: pnpm gen query <slice> <endpoint> [--dry-run]');
  }

  const { modules, endpoints } = await loadContract();
  const endpoint = describeEndpoint(endpointName, endpoints, modules);
  const read = (path: string) => {
    const full = join(root, path);
    return existsSync(full) ? readFileSync(full, 'utf8') : undefined;
  };
  const changes = planQuery(slice, endpoint, read);
  const paths = [...changes.keys()].sort();

  for (const path of paths) {
    console.log(
      `${read(path) === undefined ? 'create' : 'update'} web/${path}`,
    );
  }
  if (dryRun) return;

  for (const path of paths) {
    const full = join(root, path);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, changes.get(path) as string);
  }
  const format = spawnSync(
    join(webRoot, 'node_modules', '.bin', 'oxfmt'),
    [
      '-c',
      join(webRoot, '.oxfmtrc.json'),
      ...paths.map((path) => join(root, path)),
    ],
    { encoding: 'utf8' },
  );
  if (format.status !== 0) {
    throw new GenError(`oxfmt failed:\n${format.stdout}${format.stderr}`);
  }

  const name = endpoint.name.charAt(0).toUpperCase() + endpoint.name.slice(1);
  console.log(`
Next:
- In the component: const { data } = use${name}(${endpoint.params.join(', ')});
- Screen needs another shape: add \`select: toX\` to the queries entry; the component's type is ReturnType<typeof toX>.
- Failure cases in a test: worker.use(mockEndpoint(endpoints.${endpoint.name}, ({ error }) => error(404, '...'))).
- Run pnpm check.`);
};

try {
  await run(process.argv.slice(2));
} catch (error) {
  if (error instanceof GenError) {
    console.error(`gen: ${error.message}`);
    process.exit(1);
  }
  throw error;
}
