import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { afterEach, beforeEach, test } from "node:test";

const HOOK = resolve(import.meta.dirname, "../../.claude/hooks/guard-implementer.sh");
const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith("GIT_")));
const LOCKED = "web/src/core/auth/__tests__/login.acceptance.browser.spec.tsx";

const run = (input) => spawnSync("sh", [HOOK], { input: JSON.stringify({ cwd: repo, ...input }), env, encoding: "utf-8" }).status;
const edit = (file_path, agent_type = "implementer") =>
  run({ agent_type, hook_event_name: "PreToolUse", tool_name: "Edit", tool_input: { file_path } });
const bash = (command, agent_type = "implementer") =>
  run({ agent_type, hook_event_name: "PreToolUse", tool_name: "Bash", tool_input: { command } });

const git = (...args) =>
  execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], {
    cwd: repo,
    env,
    stdio: "pipe",
  });

let repo;

beforeEach(() => {
  repo = mkdtempSync(join(tmpdir(), "guard-"));
  mkdirSync(dirname(join(repo, LOCKED)), { recursive: true });
  writeFileSync(join(repo, LOCKED), "locked");
  git("init");
  git("add", "-A");
  git("commit", "-m", "lock");
});

afterEach(() => rmSync(repo, { recursive: true, force: true }));

test("the implementer cannot edit locked tests, locks, specs or checks", () => {
  for (const path of [
    `/repo/${LOCKED}`,
    LOCKED,
    "/repo/docs/specs/locks.json",
    "/repo/docs/specs/login.md",
    "/repo/scripts/check-locks.mjs",
    "/repo/.claude/hooks/guard-implementer.sh",
    "/repo/.claude/settings.json",
    "/repo/.github/workflows/check.yml",
  ]) {
    assert.equal(edit(path), 2, path);
  }
});

test("the implementer can edit code and its own tests", () => {
  for (const path of ["/repo/api/src/auth/session/sessionService.ts", "/repo/api/src/auth/__tests__/x.spec.ts"]) {
    assert.equal(edit(path), 0, path);
  }
});

test("the implementer cannot lock or use git", () => {
  for (const command of ['pnpm "spec:lock" login', "node scripts/check-locks.mjs --update login", "cd x && git commit -m y"]) {
    assert.equal(bash(command), 2, command);
  }
  assert.equal(bash("pnpm check"), 0);
});

test("other agents are not affected", () => {
  assert.equal(edit(LOCKED, "general-purpose"), 0);
  assert.equal(run({ hook_event_name: "PreToolUse", tool_name: "Bash", tool_input: { command: "pnpm spec:lock login" } }), 0);
});

test("a change made through a script is put back and reported", () => {
  const after = () =>
    run({ agent_type: "implementer", hook_event_name: "PostToolUse", tool_name: "Bash", cwd: join(repo, "web"), tool_input: {} });
  writeFileSync(join(repo, "web/src/code.ts"), "code");
  assert.equal(after(), 0);
  writeFileSync(join(repo, LOCKED), "weaker");
  assert.equal(after(), 2);
  assert.equal(readFileSync(join(repo, LOCKED), "utf-8"), "locked");
  assert.equal(readFileSync(join(repo, "web/src/code.ts"), "utf-8"), "code");
  rmSync(join(repo, LOCKED));
  assert.equal(after(), 2);
  assert.equal(readFileSync(join(repo, LOCKED), "utf-8"), "locked");
});

test("a script that changes a locked test and then fails is handled too", () => {
  writeFileSync(join(repo, LOCKED), "weaker");
  assert.equal(run({ agent_type: "implementer", hook_event_name: "PostToolUseFailure", tool_name: "Bash", tool_input: {} }), 2);
  assert.equal(readFileSync(join(repo, LOCKED), "utf-8"), "locked");
});

test("a new acceptance test is moved out of the tree, and its text is kept", () => {
  const added = join(repo, "web/src/new.acceptance.spec.ts");
  writeFileSync(added, "new");
  assert.equal(run({ agent_type: "implementer", hook_event_name: "PostToolUse", tool_name: "Bash", tool_input: {} }), 2);
  assert.equal(existsSync(added), false);
  const rejected = join(repo, ".git/implementer-rejected");
  const [call] = readdirSync(rejected);
  assert.equal(readFileSync(join(rejected, call, "web/src/new.acceptance.spec.ts"), "utf-8"), "new");
});

test("nothing runs while a new acceptance test is not committed", () => {
  writeFileSync(join(repo, "web/src/new.acceptance.spec.ts"), "of the lead agent");
  assert.equal(bash("pnpm check"), 2);
});

test("nothing runs while a locked test has uncommitted changes, so putting it back never loses someone else's edit", () => {
  writeFileSync(join(repo, LOCKED), "edit of the lead agent");
  assert.equal(bash("pnpm check"), 2);
  assert.equal(readFileSync(join(repo, LOCKED), "utf-8"), "edit of the lead agent");
});
