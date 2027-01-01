import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { basename, join, relative } from "node:path";
import { ACCEPTANCE_FILE, specAcIds, testIds } from "./acceptance-tests.mjs";

const PACKAGES = ["api", "web"];
const LOCKS_PATH = "docs/specs/locks.json";
const SKIP_DIRS = new Set(["node_modules", ".git", "dist", "build", "coverage", ".turbo"]);
const BANNED = /\b(?:it|test|describe)\.(?:skip|only|todo)\b|\bx(?:it|describe)\(/;

const hash = (path) =>
  createHash("sha256").update(readFileSync(path)).digest("hex");

const locks = JSON.parse(readFileSync(LOCKS_PATH, "utf-8"));

const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.isDirectory()) return SKIP_DIRS.has(entry.name) ? [] : walk(join(dir, entry.name));
    return ACCEPTANCE_FILE.test(entry.name) ? [join(dir, entry.name)] : [];
  });

const formatProblems = (paths) =>
  PACKAGES.filter((name) => existsSync(join(name, ".oxfmtrc.json"))).flatMap((name) => {
    const files = paths.filter((path) => path.startsWith(`${name}/`)).map((path) => relative(name, path));
    if (files.length === 0) return [];
    const { status, stdout, stderr, error } = spawnSync("node_modules/.bin/oxfmt", ["--check", ...files], {
      cwd: name,
      encoding: "utf-8",
      env: { PATH: process.env.PATH },
    });
    if (status === 0) return [];
    return [`oxfmt --check in ${name}/:\n${error?.message ?? `${stdout}${stderr}`.trim()}`];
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
  const found = PACKAGES.flatMap(walk).filter((path) => idsIn(path).some((id) => ids.includes(id)));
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
  const unformatted = formatProblems(paths);
  if (unformatted.length > 0) {
    console.error(`Not locked: a test of ${spec} did not pass the format check\n${unformatted.join("\n")}`);
    process.exit(1);
  }
  locks[spec] = Object.fromEntries(paths.map((path) => [path, hash(path)]));
  writeFileSync(spec, text.replace(/^Status:\s*draft\s*$/m, "Status: locked"));
  writeFileSync(LOCKS_PATH, `${JSON.stringify(locks, null, 2)}\n`);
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
  console.error("A locked test changes only after the maintainer's ok to the behaviour, and before the code work starts. Rule: docs/specs/README.md");
  process.exit(1);
}
console.log("Locks OK");
