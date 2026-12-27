import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { createFixture } from "./fixture.mjs";

let repo;
beforeEach(() => {
  repo = createFixture();
});
afterEach(() => repo.remove());

const env = "process.env";
const url = "new URL('../dist', import.meta.url)";

for (const [name, path, code, expected] of [
  ["a file URL read with .pathname", "web/scripts/a.mjs", `const dir = ${url}${"."}pathname;\n`, /fileURLToPath/],
  ["a child process that gets the whole environment", "api/src/a.ts", `run({ env: { ...${env}, PGHOST: "x" } });\n`, /DATABASE_URL/],
  ["a reply that never ends", "web/src/a.browser.spec.tsx", `await delay(${"'infinite'"});\n`, /untilTestEnds/],
]) {
  test(`${name} fails`, () => {
    repo.write(path, `\n${code}`);
    const { status, output } = repo.run("check-escapes.mjs");
    assert.equal(status, 1);
    assert.match(output, expected);
    assert.ok(output.includes(`${path}:2:`), output);
  });
}

test("the safe forms pass", () => {
  repo.write("web/scripts/a.mjs", `fileURLToPath(${url});\n`);
  repo.write("api/src/a.ts", `run({ env: { PATH: ${env}.PATH } });\n`);
  repo.write("web/src/a.browser.spec.tsx", "await delay(200);\n");
  assert.equal(repo.run("check-escapes.mjs").status, 0);
});
