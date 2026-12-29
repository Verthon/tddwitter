import { globSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const webDir = process.argv[2] ?? fileURLToPath(new URL('..', import.meta.url));
const distDir = join(webDir, 'dist');
const alwaysShipped = 'react';
const installed = /.*\/node_modules\/((?:@[^/]+\/)?[^/]+)\//;
const pnpmFolder = /\/\.pnpm\/((?:@[^/+]+\+)?[^/@]+@[^/_(]+)/;

const { dependencies = {}, devDependencies = {} } = JSON.parse(
  readFileSync(join(webDir, 'package.json'), 'utf8'),
);

const maps = globSync('**/*.map', { cwd: distDir }).map((file) =>
  join(distDir, file),
);
const sources = maps
  .filter((file) => file.endsWith('.js.map'))
  .flatMap((file) => JSON.parse(readFileSync(file, 'utf8')).sources);
for (const file of maps) {
  rmSync(file);
}

const shipped = new Map();
for (const source of sources) {
  const name = source.match(installed)?.[1];
  if (name) {
    shipped.set(name, source.match(pnpmFolder)?.[1].replace('+', '/') ?? name);
  }
}

if (!shipped.has(alwaysShipped)) {
  console.error(
    `check-bundle-deps: "${alwaysShipped}" not found in the source maps of ${distDir}, so the check cannot see the bundle. Run the build first`,
  );
  process.exit(1);
}

const names = [...shipped.keys()].sort((a, b) => a.localeCompare(b));
const dev = names.filter((name) => name in devDependencies);
if (dev.length > 0) {
  console.error(
    'check-bundle-deps: devDependencies reached the production build',
  );
  for (const name of dev) {
    console.error(`  ${shipped.get(name)}`);
  }
  console.error(
    'Remove the import. If users need the package, move it to dependencies.',
  );
  process.exit(1);
}

const indirect = names.filter((name) => !(name in dependencies));
console.log(
  `check-bundle-deps: ${names.length} packages, no devDependencies. Not in package.json: ${indirect.map((name) => shipped.get(name)).join(', ') || 'none'}`,
);
