import assert from "node:assert/strict";
import { chmodSync, mkdirSync, readFileSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, test } from "node:test";
import { createFixture, REPO } from "./fixture.mjs";

const SPEC = "docs/specs/post.md";
const TEST = "api/src/post/__tests__/post.acceptance.spec.ts";
const WEB_TEST = "web/src/post/__tests__/post.acceptance.browser.spec.tsx";
const OTHER = "api/src/like/__tests__/like.acceptance.spec.ts";

const spec = (status) => `# Post\n\nStatus: ${status}\n\n## Commands\n\n### Publish\n- AC-POST-01: Given a text When sent Then it is shown\n`;
const suite = (...lines) => ['describe("Publish", () => {', ...lines, "});", ""].join("\n");
const NAMED = '  it("AC-POST-01: a post is shown", () => {});';

let repo;
beforeEach(() => {
  repo = createFixture({ [SPEC]: spec("draft"), "docs/specs/locks.json": "{}", [TEST]: suite(NAMED), "web/src/index.tsx": "" });
});
afterEach(() => repo.remove());

const lock = () => repo.run("check-locks.mjs", "--update", "post");
const locks = () => JSON.parse(readFileSync(join(repo.root, "docs/specs/locks.json"), "utf-8"));
const refuses = ({ status, output }, expected) => {
  assert.equal(status, 1);
  assert.match(output, expected);
};
const trace = () => repo.run("check-traceability.mjs", ".");

test("a locked spec with a test per criterion passes", () => {
  assert.equal(lock().status, 0);
  assert.equal(repo.run("check-locks.mjs").status, 0);
  assert.equal(trace().status, 0);
});

test("a title on the line after it( counts", () => {
  repo.write(TEST, suite("  it(", '    "AC-POST-01: a post is shown",', "    () => {},", "  );"));
  assert.equal(lock().status, 0);
  assert.equal(trace().status, 0);
});

for (const [name, line] of [
  ["a commented-out test", `  // ${NAMED.trim()}`],
  ["an ID inside another string", '  const note = "AC-POST-01: a post is shown";'],
]) {
  test(`${name} is not coverage`, () => {
    repo.write(TEST, suite(line));
    refuses(lock(), /No acceptance test names an AC/);
    repo.write(SPEC, spec("locked"));
    repo.write("docs/specs/locks.json", JSON.stringify({ [SPEC]: { [TEST]: "x" } }));
    refuses(trace(), /AC-POST-01 has no test/);
  });
}

test("an acceptance test without an AC ID fails", () => {
  repo.write(TEST, suite(NAMED, '  it("a visitor can post", () => {});'));
  refuses(trace(), /must start with its AC ID/);
});

test("a file that only mentions the ID is not locked with the spec", () => {
  repo.write(OTHER, "// see AC-POST-01\n");
  lock();
  assert.deepEqual(Object.keys(locks()[SPEC]), [TEST]);
});

test("a changed locked test fails", () => {
  lock();
  repo.write(TEST, suite(NAMED, ""));
  refuses(repo.run("check-locks.mjs"), /changed but is locked/);
});

test("a lock that stops at the spec leaves locks.json as it was", () => {
  chmodSync(join(repo.root, SPEC), 0o444);
  refuses(lock(), /EACCES/);
  assert.deepEqual(locks(), {});
});

test("a lock that stops at locks.json is reported, and locking again repairs it", () => {
  const path = join(repo.root, "docs/specs/locks.json");
  chmodSync(path, 0o444);
  refuses(lock(), /EACCES/);
  refuses(trace(), /Status locked but no locked test files/);
  chmodSync(path, 0o644);
  assert.equal(lock().status, 0);
  assert.equal(trace().status, 0);
});

test("a second lock that stops at locks.json is reported when the tests changed", () => {
  lock();
  repo.write(SPEC, spec("draft"));
  repo.write(TEST, suite(NAMED, ""));
  chmodSync(join(repo.root, "docs/specs/locks.json"), 0o444);
  refuses(lock(), /EACCES/);
  refuses(repo.run("check-locks.mjs"), /changed but is locked/);
});

test("an entry lost to another lock run is reported", () => {
  lock();
  repo.write("docs/specs/locks.json", "{}");
  refuses(trace(), /Status locked but no locked test files/);
});

const FORMATTED = "describe('Publish', () => {\n  it('AC-POST-01: a post is shown', () => {});\n});\n";
const withWebFormatter = () => {
  repo.write("web/.oxfmtrc.json", readFileSync(join(REPO, "web/.oxfmtrc.json"), "utf-8"));
  symlinkSync(join(REPO, "web/node_modules"), join(repo.root, "web/node_modules"));
};
const specText = () => readFileSync(join(repo.root, SPEC), "utf-8");

test("a test formatted with the config of its package is locked", () => {
  withWebFormatter();
  repo.write(WEB_TEST, FORMATTED);
  assert.equal(lock().status, 0);
  assert.deepEqual(Object.keys(locks()[SPEC]), [TEST, WEB_TEST]);
});

test("an unformatted test is refused and nothing is written", () => {
  withWebFormatter();
  repo.write(WEB_TEST, FORMATTED.replaceAll("'", '"'));
  refuses(lock(), /Not locked[\s\S]*post\.acceptance\.browser\.spec\.tsx/);
  assert.deepEqual(locks(), {});
  assert.equal(specText(), spec("draft"));
});

test("a test is refused when the formatter cannot run", () => {
  repo.write("web/.oxfmtrc.json", "{}");
  mkdirSync(join(repo.root, "web/node_modules"));
  repo.write(WEB_TEST, FORMATTED);
  refuses(lock(), /Not locked[\s\S]*ENOENT/);
  assert.deepEqual(locks(), {});
  assert.equal(specText(), spec("draft"));
});
