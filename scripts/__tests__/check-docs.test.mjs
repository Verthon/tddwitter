import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { createFixture } from "./fixture.mjs";

const pkg = (...names) => JSON.stringify({ scripts: Object.fromEntries(names.map((name) => [name, "x"])) });
const LOG = "docs/decision-log.md";
const entry = (number, ...fields) =>
  `## D-${String(number).padStart(3, "0")}. Title\n${fields.map((field) => `- ${field}: text\n`).join("")}\n`;
const old = Array.from({ length: 22 }, (_, i) => entry(i + 1, "Date")).join("");
const FULL = ["Date", "Decided by", "What", "Why", "Rejected", "Overturn if", "Learn"];

let repo;
beforeEach(() => {
  repo = createFixture({
    "package.json": pkg("check"),
    "api/package.json": pkg("check"),
    "web/package.json": pkg("check", "check:mocks"),
    "contract/package.json": pkg("check"),
    [LOG]: old,
  });
});
afterEach(() => repo.remove());

const check = () => repo.run("check-docs.mjs");

test("a web script named without its package fails outside web/", () => {
  repo.write("docs/architecture/testing.md", "Run `pnpm check:mocks`.\n");
  assert.match(check().output, /testing\.md:1: "pnpm check:mocks" is not a script\. Write pnpm --filter web check:mocks/);
});

test("scripts that exist and pnpm's own commands pass", () => {
  repo.write("docs/architecture/testing.md", "`pnpm check`, `pnpm --filter web check:mocks`, `pnpm install`\n");
  repo.write("web/AGENTS.md", "`pnpm check:mocks`\n");
  assert.equal(check().status, 0);
});

test("a new decision needs every field", () => {
  repo.write(LOG, old + entry(23, ...FULL.filter((field) => field !== "Learn")));
  assert.match(check().output, /D-023 has no "Learn"/);
  repo.write(LOG, old + entry(23, ...FULL));
  assert.equal(check().status, 0);
});

test("a decision number that is used twice fails", () => {
  repo.write(LOG, old + entry(22, ...FULL));
  assert.match(check().output, /D-022 is out of order/);
});
