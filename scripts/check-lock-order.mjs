import { execFileSync } from "node:child_process";
import { ACCEPTANCE_FILE } from "./acceptance-tests.mjs";

const [base = "origin/main", head = "HEAD"] = process.argv.slice(2);

const isLocked = (path) => path === "docs/specs/locks.json" || ACCEPTANCE_FILE.test(path);

const CODE = /^(?:api|web)\/src\/|^api\/db\/migrations\//;
const NOT_CODE = /\/(?:__tests__|test-utils|mocks)\/|^web\/src\/test\/|\/i18n\/[^/]+\.json$|\.spec\.tsx?$/;
const isCode = (path) => CODE.test(path) && !NOT_CODE.test(path);

const git = (...args) => execFileSync("git", args, { encoding: "utf-8" });
const names = (command, ...args) =>
  git(command, "--name-only", "--no-renames", "-z", ...args).split("\0").filter(Boolean);
const short = (sha) => sha.slice(0, 8);

const blob = (sha, path) => git("ls-tree", sha, "--", path);

const droppedInMerge = (sha) => {
  const [first, second, ...more] = git("show", "-s", "--format=%P", sha).trim().split(" ");
  if (!second) return [];
  const parents = [first, second, ...more];
  const paths = new Set(parents.flatMap((parent) => names("diff", parent, sha)).filter(isLocked));
  if (more.length > 0) return [...paths];
  const base = git("merge-base", first, second).trim();
  return [...paths].filter((path) => {
    const [ours, theirs, result, before] = [first, second, sha, base].map((commit) => blob(commit, path));
    return !((result === theirs && ours === before) || (result === ours && theirs === before));
  });
};

const commits = git("rev-list", "--reverse", "--topo-order", `${base}..${head}`).split("\n").filter(Boolean);

const errors = [];
let codeStart;

for (const sha of commits) {
  const files = names("diff-tree", "-r", "-c", "--root", "--no-commit-id", sha);
  const locked = [...new Set([...files.filter(isLocked), ...droppedInMerge(sha)])];
  const code = files.find(isCode);
  if (codeStart) {
    for (const path of locked) {
      errors.push(`${short(sha)} changes ${path}, but the code work started in ${short(codeStart)}`);
    }
  } else if (code) {
    for (const path of locked) errors.push(`${short(sha)} changes ${path} together with code (${code})`);
    codeStart = sha;
  }
}

if (errors.length > 0) {
  console.error(errors.join("\n"));
  console.error("Acceptance tests and locks change only before the first code commit of a branch. Rule: docs/specs/README.md");
  process.exit(1);
}
console.log(`Lock order OK (${commits.length} commits, code starts in ${codeStart ? short(codeStart) : "none"})`);
