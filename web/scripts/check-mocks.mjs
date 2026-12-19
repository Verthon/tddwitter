import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const srcDir = join(root, 'src');

const listFiles = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? listFiles(path) : [path];
  });

const mockFiles = listFiles(srcDir)
  .map((file) => relative(root, file))
  .filter((file) => file.split(sep).includes('mocks'));

const jsonInMocks = mockFiles.filter((file) =>
  file.toLowerCase().endsWith('.json'),
);

const statePatterns = [
  { pattern: /\bnew (Weak)?(Map|Set)\s*[<(]/, label: 'new Map/Set' },
  { pattern: /^(export\s+)?(let|var)\s/, label: 'module-level let/var' },
];

const stateInMocks = mockFiles
  .filter((file) => /\.tsx?$/.test(file))
  .flatMap((file) =>
    readFileSync(join(root, file), 'utf8')
      .split('\n')
      .flatMap((line, index) =>
        statePatterns
          .filter(({ pattern }) => pattern.test(line))
          .map(({ label }) => `  ${file}:${index + 1} ${label}`),
      ),
  );

let failed = false;

if (jsonInMocks.length > 0) {
  console.error(
    'check-mocks: JSON files are not allowed in mocks/, build fixtures with a Test Data Builder instead',
  );
  for (const file of jsonInMocks) {
    console.error(`  ${file}`);
  }
  failed = true;
}

if (stateInMocks.length > 0) {
  console.error(
    'check-mocks: state in mocks/ must come from createMockStore (src/integrations/mockStore.ts), so it resets after each test',
  );
  for (const hit of stateInMocks) {
    console.error(hit);
  }
  failed = true;
}

if (failed) {
  process.exit(1);
}

console.log(
  'check-mocks: no JSON fixtures and no unregistered state in mocks/',
);
