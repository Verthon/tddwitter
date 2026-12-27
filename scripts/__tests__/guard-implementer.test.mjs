import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";

const HOOK = resolve(import.meta.dirname, "../../.claude/hooks/guard-implementer.sh");
const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith("GIT_")));
const LOCKED = "web/src/core/auth/__tests__/login.acceptance.browser.spec.tsx";

const run = (input) => spawnSync("sh", [HOOK], { input: JSON.stringify(input), env, encoding: "utf-8" }).status;
const edit = (file_path, agent_type = "implementer") =>
  run({ agent_type, hook_event_name: "PreToolUse", tool_name: "Edit", tool_input: { file_path } });
const bash = (command, agent_type = "implementer") =>
  run({ agent_type, hook_event_name: "PreToolUse", tool_name: "Bash", tool_input: { command } });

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

test("a change made through a script is reported after the call", () => {
  const repo = mkdtempSync(join(tmpdir(), "guard-"));
  const git = (...args) =>
    execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], {
      cwd: repo,
      env,
      stdio: "pipe",
    });
  const after = () =>
    run({ agent_type: "implementer", hook_event_name: "PostToolUse", tool_name: "Bash", cwd: join(repo, "web"), tool_input: {} });
  try {
    mkdirSync(dirname(join(repo, LOCKED)), { recursive: true });
    writeFileSync(join(repo, LOCKED), "locked");
    git("init");
    git("add", "-A");
    git("commit", "-m", "lock");
    writeFileSync(join(repo, "web/src/code.ts"), "code");
    assert.equal(after(), 0);
    writeFileSync(join(repo, LOCKED), "weaker");
    assert.equal(after(), 2);
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});
