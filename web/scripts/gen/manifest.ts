import { fix } from './errors.ts';

export type QueryEntry = {
  block: 'query' | 'infiniteQuery';
  slice: string;
  endpoint: string;
};

export type MutationEntry = {
  block: 'mutation';
  slice: string;
  endpoint: string;
  sets?: string;
  invalidates?: string[];
};

export type Entry = QueryEntry | MutationEntry;

export type Manifest = { blocks: Entry[] };

export const manifestPath = 'gen.json';

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string');

const parseEntry = (raw: unknown, index: number): Entry => {
  const where = `${manifestPath} blocks[${index}]`;
  if (typeof raw !== 'object' || raw === null) {
    throw fix(`${where} must be an object`);
  }
  const entry = raw as Record<string, unknown>;
  if (typeof entry.slice !== 'string' || typeof entry.endpoint !== 'string') {
    throw fix(`${where} needs "slice" and "endpoint" strings`);
  }
  if (entry.block === 'query' || entry.block === 'infiniteQuery') {
    return { block: entry.block, slice: entry.slice, endpoint: entry.endpoint };
  }
  if (entry.block === 'mutation') {
    if (entry.sets !== undefined && typeof entry.sets !== 'string') {
      throw fix(`${where} "sets" must be a query endpoint name`);
    }
    if (entry.invalidates !== undefined && !isStringArray(entry.invalidates)) {
      throw fix(`${where} "invalidates" must be a list of slice names`);
    }
    return {
      block: 'mutation',
      slice: entry.slice,
      endpoint: entry.endpoint,
      ...(entry.sets === undefined ? {} : { sets: entry.sets }),
      ...(entry.invalidates === undefined
        ? {}
        : { invalidates: [...new Set(entry.invalidates)].sort() }),
    };
  }
  throw fix(`${where} "block" must be "query", "infiniteQuery" or "mutation"`);
};

export const parseManifest = (text: string | undefined): Manifest => {
  if (text === undefined) return { blocks: [] };
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw fix(`${manifestPath} is not valid JSON`);
  }
  const blocks = (raw as { blocks?: unknown }).blocks;
  if (!Array.isArray(blocks)) {
    throw fix(`${manifestPath} must be { "blocks": [...] }`);
  }
  return { blocks: sortEntries(blocks.map(parseEntry)) };
};

const entryKey = (entry: Entry): string => `${entry.slice} ${entry.endpoint}`;

export const sortEntries = (entries: Entry[]): Entry[] =>
  [...entries].sort((a, b) => entryKey(a).localeCompare(entryKey(b)));

export const upsertEntry = (manifest: Manifest, entry: Entry): Manifest => ({
  blocks: sortEntries([
    ...manifest.blocks.filter((other) => entryKey(other) !== entryKey(entry)),
    entry,
  ]),
});

export const removeEntry = (
  manifest: Manifest,
  slice: string,
  endpoint: string,
): Manifest => {
  const key = `${slice} ${endpoint}`;
  if (!manifest.blocks.some((entry) => entryKey(entry) === key)) {
    throw fix(
      `${manifestPath} has no block for ${slice} ${endpoint} (generated: ${
        sortEntries(manifest.blocks).map(entryKey).join(', ') || 'none'
      })`,
    );
  }
  return {
    blocks: manifest.blocks.filter((entry) => entryKey(entry) !== key),
  };
};

export const serializeManifest = (manifest: Manifest): string =>
  `${JSON.stringify({ blocks: sortEntries(manifest.blocks) }, null, 2)}\n`;
