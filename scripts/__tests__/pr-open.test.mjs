import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { createFixture, REPO } from "./fixture.mjs";

const URL = "https://github.com/owner/repo/pull/7";

const open = (t, { create = `echo ${URL}`, comment = "true" }, ...args) => {
  const fixture = createFixture({
    gh: `#!/bin/sh\nprintf '%s\\n' "$*" >> "$(dirname "$0")/calls"\ncase "$2" in\n  create) ${create} ;;\n  comment) ${comment} ;;\nesac\n`,
  });
  t.after(fixture.remove);
  chmodSync(join(fixture.root, "gh"), 0o755);
  const { status, stdout, stderr } = spawnSync("sh", [join(REPO, "scripts/pr-open.sh"), ...args], {
    encoding: "utf-8",
    env: { PATH: `${fixture.root}:${process.env.PATH}` },
  });
  const calls = join(fixture.root, "calls");
  return { status, stdout, stderr, calls: existsSync(calls) ? readFileSync(calls, "utf-8").trim().split("\n") : [] };
};

test("opens the PR and requests a review on it", (t) => {
  const { status, stdout, calls } = open(t, {}, "--title", "a title", "--fill");
  assert.equal(status, 0);
  assert.match(stdout, new RegExp(URL));
  assert.deepEqual(calls, ["pr create --title a title --fill", `pr comment ${URL} --body @coderabbitai review`]);
});

test("requests no review when the PR was not opened", (t) => {
  const { status, calls } = open(t, { create: "exit 3" }, "--fill");
  assert.equal(status, 3);
  assert.deepEqual(calls, ["pr create --fill"]);
});

test("requests no review on a dry run", (t) => {
  const { status, calls } = open(t, { create: "echo Would have created a Pull Request" }, "--dry-run");
  assert.equal(status, 0);
  assert.deepEqual(calls, ["pr create --dry-run"]);
});

test("names the next command when the review request fails", (t) => {
  const { status, stdout, stderr } = open(t, { comment: "exit 1" }, "--fill");
  assert.equal(status, 1);
  assert.match(stdout, new RegExp(URL));
  assert.match(stderr, new RegExp(`pnpm pr:review ${URL}`));
});

test("requests a review and keeps the error when the PR was opened with a failure", (t) => {
  const { status, stdout, calls } = open(t, { create: `echo ${URL}; exit 3` }, "--fill");
  assert.equal(status, 3);
  assert.match(stdout, new RegExp(URL));
  assert.deepEqual(calls, ["pr create --fill", `pr comment ${URL} --body @coderabbitai review`]);
});

test("refuses to open the PR in the browser", (t) => {
  const { status, calls } = open(t, {}, "--web");
  assert.equal(status, 1);
  assert.deepEqual(calls, []);
});
