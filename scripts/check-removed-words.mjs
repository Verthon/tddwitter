import { execFileSync } from "node:child_process";
import { existsSync, lstatSync, readFileSync } from "node:fs";

const REMOVED = /jwt|(?:access|refresh)[ _-]?token/i;
const REPLACED_BY = "Login uses server sessions (docs/specs/login.md, D-015)";

const SKIPPED = [
  { path: "docs/decision-log.md", reason: "history" },
  { path: "docs/logs/", reason: "history" },
  { path: "docs/findings/", reason: "history" },
  { path: "arch/adr/", reason: "history" },
  { path: "api/db/migrations/", reason: "history: old migrations are never edited, and the one that drops the old table names it" },
  { path: "docs/tasks/auth.md", reason: "plans the removal, so it names the files to delete. The task file is deleted when auth is done" },
  { path: "scripts/check-removed-words.mjs", reason: "holds the words" },
  { path: "pnpm-lock.yaml", reason: "generated, names packages of other people" },
];

const ALLOWED_LINES = [
  {
    path: "docs/specs/login.md",
    line: "- This replaces JWT access tokens and rotating refresh tokens (D-015).",
    reason: "says once what the sessions replaced",
  },
  {
    path: "web/docs/zod-mini.md",
    line: "z.jwt(opts?)",
    reason: "a validator in the reference of a library, not our login",
  },
];

const SECRET = /(?:^|\/)(?:\.env[^/]*$|secrets\/)/;
const BINARY = /\.(?:png|jpe?g|gif|webp|avif|ico|woff2?|ttf|pdf)$/;

const files = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], {
  encoding: "utf-8",
})
  .split("\0")
  .filter((path) => path && !SECRET.test(path) && !BINARY.test(path) && existsSync(path) && lstatSync(path).isFile());

const isSkipped = (file) => SKIPPED.some(({ path }) => (path.endsWith("/") ? file.startsWith(path) : file === path));
const isAllowed = (file, line) => ALLOWED_LINES.some((allowed) => allowed.path === file && allowed.line === line.trim());

const errors = [];
const usedLines = new Set();

for (const { path } of SKIPPED) {
  if (!existsSync(path)) errors.push(`scripts/check-removed-words.mjs: "${path}" no longer exists; remove it from SKIPPED`);
}

for (const file of new Set(files)) {
  if (isSkipped(file)) continue;
  if (REMOVED.test(file)) errors.push(`${file}: the file name uses a removed word`);
  readFileSync(file, "utf-8")
    .split("\n")
    .forEach((line, i) => {
      if (!REMOVED.test(line)) return;
      if (isAllowed(file, line)) {
        usedLines.add(`${file}: ${line.trim()}`);
        return;
      }
      errors.push(`${file}:${i + 1}: "${line.match(REMOVED)[0]}" is a word of the old login`);
    });
}

for (const { path, line } of ALLOWED_LINES) {
  if (!usedLines.has(`${path}: ${line}`)) {
    errors.push(`scripts/check-removed-words.mjs: "${line}" is no longer in ${path}; remove it from ALLOWED_LINES`);
  }
}

if (errors.length > 0) {
  console.error(errors.join("\n"));
  console.error(`${REPLACED_BY}. Change the text or delete the file. Only history may keep these words.`);
  process.exit(1);
}
console.log(`Removed words OK (${files.length} files)`);
