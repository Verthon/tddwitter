import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

const root = process.argv[2] ?? ".";
const SPECS_DIR = join(root, "docs/specs");
const LOCKS_PATH = join(SPECS_DIR, "locks.json");
const SKIP_DIRS = new Set(["node_modules", ".git", "dist", "build", "coverage", ".turbo"]);
const AC_LINE = /^- (AC-[A-Z0-9]+-\d+)\b/;
const AC_PREFIX = /^(AC-[A-Z0-9]+-\d+):/;
const EACH = /\b(?:it|test|describe)(?:\.\w+)*\.each\b/;
const TEST_TITLE = /^\s*(?:it|test)(?:\.\w+)*\(\s*(["'`])(.*?)\1/;
const DESCRIBE_TITLE = /^\s*describe(?:\.\w+)*\(\s*(["'`])(.*?)\1/;
const TECHNICAL =
  /\b(?:GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\b|(?:^|\s)\/\w|\b(?:200|201|204|301|302|303|304|307|308|400|401|403|404|405|409|410|422|429|500|502|503|504)\b|\breturns?\b/;
const STATUS = /^Status:\s*(draft|locked|done)\s*$/m;

const testIds = (text) =>
  text.split("\n").flatMap((line) => line.match(TEST_TITLE)?.[2].match(AC_PREFIX)?.[1] ?? []);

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
const capabilities = new Set();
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
  const commands = text.split(/^## /m).find((section) => section.startsWith("Commands"));
  for (const [, heading] of (commands ?? "").matchAll(/^### (.+?)\s*$/gm)) capabilities.add(heading);
  if (status === "draft") continue;
  if (seen.size === 0) errors.push(`${key}: Status ${status} but no ACs`);
  const lockedFiles = Object.keys(locks[key] ?? {});
  if (lockedFiles.length === 0) {
    errors.push(`${key}: Status ${status} but no locked test files in locks.json`);
    continue;
  }
  const tested = new Set(lockedFiles.flatMap((file) => testIds(readFileSync(join(root, file), "utf-8"))));
  for (const id of seen) {
    if (!tested.has(id)) errors.push(`${key}: ${id} has no test in its locked files`);
  }
}

const allIds = new Map();
for (const [key, { ids }] of specAcs) for (const id of ids) allIds.set(id, key);

const testFiles = walk(root).filter((path) => /\.acceptance\.(?:[^/]+\.)?spec\.(?:ts|tsx|js|mjs)$/.test(path));
for (const path of testFiles) {
  const text = readFileSync(path, "utf-8");
  for (const id of testIds(text)) {
    if (!allIds.has(id)) errors.push(`${relative(root, path)}: ${id} is not defined in any spec`);
  }
  text.split("\n").forEach((line, i) => {
    const at = `${relative(root, path)}:${i + 1}`;
    if (EACH.test(line)) errors.push(`${at}: no .each in acceptance tests, write one named it() per case`);
    const title = line.match(TEST_TITLE)?.[2];
    if (title !== undefined && !AC_PREFIX.test(title)) errors.push(`${at}: test name "${title}" must start with its AC ID`);
    if (title && TECHNICAL.test(title.replace(AC_PREFIX, ""))) {
      errors.push(`${at}: test name "${title}" names HTTP details; state the behaviour, keep verb, path and status in the assertions`);
    }
    const group = line.match(DESCRIBE_TITLE)?.[2];
    if (group !== undefined && !capabilities.has(group)) {
      errors.push(`${at}: describe("${group}") must equal a ### heading under ## Commands in a spec`);
    }
  });
}

if (errors.length > 0) {
  console.error([...new Set(errors)].join("\n"));
  console.error("Every AC in a locked or done spec needs a locked test named after it, and every AC ID in a test must exist in a spec.");
  process.exit(1);
}
console.log(`Traceability OK (${allIds.size} ACs, ${testFiles.length} acceptance test files)`);
