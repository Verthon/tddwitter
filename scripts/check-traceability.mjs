import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

const root = process.argv[2] ?? ".";
const SPECS_DIR = join(root, "docs/specs");
const LOCKS_PATH = join(SPECS_DIR, "locks.json");
const SKIP_DIRS = new Set(["node_modules", ".git", "dist", "build", "coverage", ".turbo"]);
const AC_LINE = /^- (AC-[A-Z0-9]+-\d+)\b/;
const AC_IN_TEST = /["'`](AC-[A-Z0-9]+-\d+):/g;
const EACH = /\b(?:it|test|describe)(?:\.\w+)*\.each\b/;
const STATUS = /^Status:\s*(draft|locked|done)\s*$/m;

const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.isDirectory()) return SKIP_DIRS.has(entry.name) ? [] : walk(join(dir, entry.name));
    return [join(dir, entry.name)];
  });

const errors = [];
const locks = JSON.parse(readFileSync(LOCKS_PATH, "utf-8"));
const specFiles = readdirSync(SPECS_DIR).filter((name) => name.endsWith(".md") && name !== "README.md");

if (specFiles.length === 0) errors.push(`No specs found in ${SPECS_DIR}`);

const specAcs = new Map();
for (const name of specFiles) {
  const path = join(SPECS_DIR, name);
  const key = relative(root, path);
  const text = readFileSync(path, "utf-8");
  const status = text.match(STATUS)?.[1];
  if (!status) {
    errors.push(`${key}: missing "Status: draft | locked | done"`);
    continue;
  }
  const ids = text.split("\n").flatMap((line) => line.match(AC_LINE)?.[1] ?? []);
  const seen = new Set();
  for (const id of ids) {
    if (seen.has(id)) errors.push(`${key}: ${id} is defined twice`);
    seen.add(id);
  }
  specAcs.set(key, { status, ids: seen });
  if (status === "draft") continue;
  if (seen.size === 0) errors.push(`${key}: Status ${status} but no ACs`);
  const lockedFiles = Object.keys(locks[key] ?? {});
  if (lockedFiles.length === 0) {
    errors.push(`${key}: Status ${status} but no locked test files in locks.json`);
    continue;
  }
  const tested = new Set(
    lockedFiles.flatMap((file) => [...readFileSync(join(root, file), "utf-8").matchAll(AC_IN_TEST)].map((m) => m[1])),
  );
  for (const id of seen) {
    if (!tested.has(id)) errors.push(`${key}: ${id} has no test in its locked files`);
  }
}

const allIds = new Map();
for (const [key, { ids }] of specAcs) for (const id of ids) allIds.set(id, key);

const testFiles = walk(root).filter((path) => /\.acceptance\.(?:[^/]+\.)?spec\.(?:ts|tsx|js|mjs)$/.test(path));
for (const path of testFiles) {
  const text = readFileSync(path, "utf-8");
  for (const [, id] of text.matchAll(AC_IN_TEST)) {
    if (!allIds.has(id)) errors.push(`${relative(root, path)}: ${id} is not defined in any spec`);
  }
  text.split("\n").forEach((line, i) => {
    if (EACH.test(line)) errors.push(`${relative(root, path)}:${i + 1}: no .each in acceptance tests, write one named it() per case`);
  });
}

if (errors.length > 0) {
  console.error([...new Set(errors)].join("\n"));
  console.error("Every AC in a locked or done spec needs a locked test named after it, and every AC ID in a test must exist in a spec.");
  process.exit(1);
}
console.log(`Traceability OK (${allIds.size} ACs, ${testFiles.length} acceptance test files)`);
