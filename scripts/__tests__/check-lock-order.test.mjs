import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { afterEach, beforeEach, test } from "node:test";

const SCRIPT = resolve(import.meta.dirname, "../check-lock-order.mjs");
const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith("GIT_")));

const LOCKED = "api/src/post/__tests__/post.acceptance.spec.ts";
const LOCKS = "docs/specs/locks.json";
const CODE = "api/src/post/postService.ts";

let repo;
let content = 0;

const git = (...args) =>
  execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], {
    cwd: repo,
    env,
    stdio: "pipe",
  });

const commit = (...paths) => {
  for (const path of paths) {
    mkdirSync(dirname(join(repo, path)), { recursive: true });
    writeFileSync(join(repo, path), `${content++}`);
  }
  git("add", "-A");
  git("commit", "-m", paths.join(" "));
};

const check = () => spawnSync("node", [SCRIPT, "main", "HEAD"], { cwd: repo, env, encoding: "utf-8" });

beforeEach(() => {
  repo = mkdtempSync(join(tmpdir(), "lock-order-"));
  git("init", "-b", "main");
  commit(LOCKED, LOCKS, CODE);
  git("switch", "-c", "slice");
});

afterEach(() => rmSync(repo, { recursive: true, force: true }));

test("passes when the tests are locked before the code", () => {
  commit(LOCKED, LOCKS);
  commit(LOCKED, LOCKS);
  commit(CODE);
  commit("docs/specs/post.md", "api/src/post/__tests__/post.spec.ts");
  assert.equal(check().status, 0);
});

test("fails when a locked test changes after the code started, also with a new lock", () => {
  commit(LOCKED, LOCKS);
  commit(CODE);
  commit(LOCKED, LOCKS);
  const { status, stderr } = check();
  assert.equal(status, 1);
  assert.match(stderr, /post\.acceptance\.spec\.ts, but the code work started/);
});

test("fails when the change is undone later", () => {
  commit(CODE);
  commit(LOCKED);
  git("revert", "--no-edit", "HEAD");
  assert.equal(check().status, 1);
});

test("fails when only the lock changes after the code started", () => {
  commit(CODE);
  commit(LOCKS);
  assert.equal(check().status, 1);
});

test("fails when a locked test is deleted after the code started", () => {
  commit(CODE);
  git("rm", LOCKED);
  git("commit", "-m", "delete");
  assert.equal(check().status, 1);
});

test("fails when tests and code arrive in one commit", () => {
  commit(LOCKED, LOCKS, CODE);
  assert.match(check().stderr, /together with code/);
});

test("contract, texts and mocks may come with the tests", () => {
  commit("contract/src/post.ts", "web/src/post/i18n/en.json", "web/src/post/mocks/postHandlers.ts");
  commit(LOCKED, LOCKS);
  commit(CODE);
  assert.equal(check().status, 0);
});

test("a locked test that arrives from main after the code started is fine", () => {
  commit(CODE);
  git("switch", "main");
  commit(LOCKED, LOCKS);
  git("switch", "slice");
  git("merge", "--no-ff", "--no-edit", "main");
  assert.equal(check().status, 0);
});

test("fails when a merge from main puts the older test back after the code started", () => {
  commit(LOCKED, LOCKS);
  commit(CODE);
  git("switch", "main");
  commit("README.md");
  git("switch", "slice");
  git("merge", "--no-ff", "--no-commit", "main");
  git("checkout", "main", "--", LOCKED, LOCKS);
  git("commit", "-m", "merge");
  assert.match(check().stderr, /post\.acceptance\.spec\.ts, but the code work started/);
});
