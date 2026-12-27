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
import type { NewFile, Project } from './command.ts';
import { type ContractModule, describeEndpoint } from './contract.ts';

export const webRoot = fileURLToPath(new URL('../..', import.meta.url));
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

const loadContract = async (): Promise<ContractModule[]> => {
  const files = readdirSync(contractSrc)
    .filter((name) => name.endsWith('.ts'))
    .sort();
  return Promise.all(
    files.map(async (file) => {
      const path = join(contractSrc, file);
      return {
        name: basename(file, '.ts'),
        source: readFileSync(path, 'utf8'),
        exports: await import(pathToFileURL(path).href),
      };
    }),
  );
};

const listFiles = (dir: string): string[] =>
  existsSync(dir)
    ? readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const path = join(dir, entry.name);
        return entry.isDirectory() ? listFiles(path) : [path];
      })
    : [];

const readIfPresent = (path: string): string => {
  try {
    return readFileSync(path, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return '';
    throw error;
  }
};

export const openProject = (root: string): Project => ({
  has: (path) => existsSync(join(root, path)),
  findExport: (dir, name) => {
    const pattern = new RegExp(
      `export\\s+(const|function|async\\s+function)\\s+${name}\\b`,
    );
    const file = listFiles(join(root, dir)).find(
      (path) => /\.tsx?$/.test(path) && pattern.test(readIfPresent(path)),
    );
    return file && relative(root, file);
  },
  findService: (endpoint, except = []) => {
    const pattern = new RegExp(`\\bendpoints\\.${endpoint}\\b`);
    const file = listFiles(join(root, 'src')).find(
      (path) =>
        /\/services\/.+\.ts$/.test(path) &&
        !path.endsWith('.spec.ts') &&
        !except.includes(relative(root, path)) &&
        pattern.test(readIfPresent(path)),
    );
    return file && relative(root, file);
  },
  slicesWithKeys: () =>
    listFiles(join(root, 'src'))
      .map((file) => relative(join(root, 'src'), file))
      .flatMap((file) => /^(.+)\/queries\/\w+Keys\.ts$/.exec(file)?.[1] ?? [])
      .sort(),
  endpoint: async (name) => {
    const modules = await loadContract();
    const endpoints = modules.find((module) => module.name === 'endpoints')
      ?.exports.endpoints as never;
    return describeEndpoint(name, endpoints, modules);
  },
});

export const formatFiles = (files: NewFile[]): NewFile[] => {
  const temp = mkdtempSync(join(tmpdir(), 'gen-format-'));
  try {
    for (const file of files) {
      mkdirSync(dirname(join(temp, file.path)), { recursive: true });
      writeFileSync(join(temp, file.path), file.content);
    }
    const result = spawnSync(
      join(webRoot, 'node_modules', '.bin', 'oxfmt'),
      [
        '-c',
        join(webRoot, '.oxfmtrc.json'),
        ...files.map((file) => join(temp, file.path)),
      ],
      { encoding: 'utf8' },
    );
    if (result.status !== 0) {
      throw new Error(`oxfmt failed:\n${result.stdout}${result.stderr}`);
    }
    return files.map((file) => ({
      ...file,
      content: readFileSync(join(temp, file.path), 'utf8'),
    }));
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
};

export const removeFile = (root: string, file: NewFile): void =>
  rmSync(join(root, file.path), { force: true });

export const writeNew = (root: string, file: NewFile): boolean => {
  const full = join(root, file.path);
  mkdirSync(dirname(full), { recursive: true });
  try {
    writeFileSync(full, file.content, { flag: 'wx' });
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'EEXIST') return false;
    throw error;
  }
};
