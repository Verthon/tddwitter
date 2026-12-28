import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { test } from "node:test";
import { REPO } from "./fixture.mjs";

const HOOK = join(REPO, ".claude/hooks/block-hook-bypass.sh");
const status = (command) =>
  spawnSync("sh", [HOOK], { input: JSON.stringify({ tool_input: { command } }), encoding: "utf-8" }).status;

for (const command of [
  "git commit --no-verify -m x",
  'git push "--no-verify"',
  "git commit -nm x",
  "git -c core.hooksPath=/dev/null commit -m x",
  "echo '{}' > docs/specs/locks.json",
  "echo '{}' > \"docs/specs/locks.json\"",
]) {
  test(`blocks ${command}`, () => assert.equal(status(command), 2));
}

for (const command of [
  "git commit -m x",
  "git config core.hooksPath .githooks",
  "pnpm spec:lock login",
  "rg -n 'pnpm spec:lock' docs/specs/README.md",
  "cat docs/specs/locks.json",
]) {
  test(`allows ${command}`, () => assert.equal(status(command), 0));
}
