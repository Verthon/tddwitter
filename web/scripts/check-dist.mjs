import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const distDir = fileURLToPath(new URL('../dist', import.meta.url));
const bannedFiles = ['mockServiceWorker.js'];
const bannedStrings = [
  'mockServiceWorker',
  'setupWorker',
  '[MSW]',
  'example.test',
];
const textExtensions = [
  '.js',
  '.mjs',
  '.css',
  '.html',
  '.json',
  '.txt',
  '.map',
];

const listFiles = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? listFiles(path) : [path];
  });

let files;
try {
  files = listFiles(distDir);
} catch {
  console.error(`check-dist: ${distDir} not found, run the build first`);
  process.exit(1);
}

const problems = files.flatMap((file) => {
  const name = relative(distDir, file);
  if (bannedFiles.some((banned) => file.endsWith(`/${banned}`))) {
    return [`${name}: mock service worker file`];
  }
  if (!textExtensions.some((extension) => file.endsWith(extension))) {
    return [];
  }
  const content = readFileSync(file, 'utf8');
  return bannedStrings
    .filter((banned) => content.includes(banned))
    .map((banned) => `${name}: contains "${banned}"`);
});

if (problems.length > 0) {
  console.error('check-dist: mock code reached the production build');
  for (const problem of problems) {
    console.error(`  ${problem}`);
  }
  process.exit(1);
}

console.log(`check-dist: ${files.length} files, no mock code`);
