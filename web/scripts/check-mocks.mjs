import { readdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const srcDir = join(root, 'src');

const listFiles = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? listFiles(path) : [path];
  });

const jsonInMocks = listFiles(srcDir)
  .map((file) => relative(root, file))
  .filter(
    (file) =>
      file.split(sep).includes('mocks') && file.toLowerCase().endsWith('.json'),
  );

if (jsonInMocks.length > 0) {
  console.error(
    'check-mocks: JSON files are not allowed in mocks/, build fixtures with a Test Data Builder instead',
  );
  for (const file of jsonInMocks) {
    console.error(`  ${file}`);
  }
  process.exit(1);
}

console.log('check-mocks: no JSON fixtures in mocks/');
