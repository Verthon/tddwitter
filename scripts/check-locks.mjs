import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { specAcIds, testIds } from "./acceptance-tests.mjs";

const LOCKS_PATH = "docs/specs/locks.json";
const SKIP_DIRS = new Set(["node_modules", ".git", "dist", "build", "coverage", ".turbo"]);
const ACCEPTANCE = /\.acceptance\.(?:.+\.)?spec\.(?:ts|tsx|js|mjs)$/;
const BANNED = /\b(?:it|test|describe)\.(?:skip|only|todo)\b|\bx(?:it|describe)\(/;

const hash = (path) =>
  createHash("sha256").update(readFileSync(path)).digest("hex");

const locks = JSON.parse(readFileSync(LOCKS_PATH, "utf-8"));

const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.isDirectory()) return SKIP_DIRS.has(entry.name) ? [] : walk(join(dir, entry.name));
    return ACCEPTANCE.test(entry.name) ? [join(dir, entry.name)] : [];
  });

if (process.argv[2] === "--update") {
  const name = basename(process.argv[3] ?? "", ".md");
  const spec = `docs/specs/${name}.md`;
  if (!name || !existsSync(spec)) {
    console.error(`No spec ${spec}. Usage: pnpm spec:lock <name>, for example pnpm spec:lock login`);
    process.exit(1);
  }
  const text = readFileSync(spec, "utf-8");
  const ids = specAcIds(text);
  const idsIn = (path) => testIds(readFileSync(path, "utf-8"));
  const found = ["api", "web"].flatMap(walk).filter((path) => idsIn(path).some((id) => ids.includes(id)));
  const paths = [...new Set([...Object.keys(locks[spec] ?? {}), ...found])].sort();
  if (paths.length === 0) {
    console.error(`No acceptance test names an AC of ${spec}`);
    process.exit(1);
  }
  const tested = new Set(paths.flatMap(idsIn));
  const untested = ids.filter((id) => !tested.has(id));
  if (untested.length > 0) {
    console.error(`Not locked: no acceptance test is named after ${untested.join(", ")} of ${spec}`);
    process.exit(1);
  }
  locks[spec] = Object.fromEntries(paths.map((path) => [path, hash(path)]));
  writeFileSync(LOCKS_PATH, `${JSON.stringify(locks, null, 2)}\n`);
  writeFileSync(spec, text.replace(/^Status:\s*draft\s*$/m, "Status: locked"));
  console.log(`Locked ${spec}:\n${paths.map((path) => `  ${path}`).join("\n")}`);
  process.exit(0);
}

const errors = [];
for (const [spec, files] of Object.entries(locks)) {
  for (const [path, expected] of Object.entries(files)) {
    if (hash(path) !== expected) {
      errors.push(`${path} changed but is locked by ${spec}`);
    }
    readFileSync(path, "utf-8")
      .split("\n")
      .forEach((line, i) => {
        if (BANNED.test(line)) errors.push(`${path}:${i + 1} skips or focuses a locked test`);
      });
  }
}

if (errors.length > 0) {
  console.error(errors.join("\n"));
  console.error("Locked acceptance tests change only with the maintainer's approval. Only the maintainer runs: pnpm spec:lock <name>");
  process.exit(1);
}
console.log("Locks OK");
