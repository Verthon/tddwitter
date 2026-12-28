import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { afterEach, beforeEach, test } from "node:test";
import { createFixture } from "./fixture.mjs";

const KNOWN = "docs/specs/mock-first-known.json";
const known = (...endpoints) => JSON.stringify({ endpoints });
const contract = (...names) =>
  `export const endpoints = { ${names.map((name) => `${name}: { mockFirst: true }`).join(", ")} };\n`;

let repo;
const git = (...args) =>
  execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], {
    cwd: repo.root,
    env: Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith("GIT_"))),
    stdio: "pipe",
  });

beforeEach(() => {
  repo = createFixture({
    "package.json": '{ "type": "module" }',
    "contract/src/endpoints.ts": contract("timeline", "like"),
    [KNOWN]: known("timeline", "like"),
  });
  git("init", "-b", "main");
  git("add", "-A");
  git("commit", "-m", "main");
  git("update-ref", "refs/remotes/origin/main", "HEAD");
});
afterEach(() => repo.remove());

const check = () => repo.run("check-mock-first.mjs", ".");

test("the list from main passes", () => assert.equal(check().status, 0));

test("a new entry in the list fails", () => {
  repo.write("contract/src/endpoints.ts", contract("timeline", "like", "follow"));
  repo.write(KNOWN, known("timeline", "like", "follow"));
  const { status, output } = check();
  assert.equal(status, 1);
  assert.match(output, /"follow" is new\. The list only shrinks/);
});

test("without origin/main a local run says that it did not compare", () => {
  git("update-ref", "-d", "refs/remotes/origin/main");
  const { status, output } = check();
  assert.equal(status, 0);
  assert.match(output, /not compared with main/);
});

test("removing an entry together with its flag passes", () => {
  repo.write("contract/src/endpoints.ts", contract("timeline"));
  repo.write(KNOWN, known("timeline"));
  assert.equal(check().status, 0);
});
