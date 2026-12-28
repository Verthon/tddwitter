import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { createFixture } from "./fixture.mjs";

const pkg = (...names) => JSON.stringify({ scripts: Object.fromEntries(names.map((name) => [name, "x"])) });
const LOG = "docs/decision-log.md";
const entry = (number, ...fields) =>
  `## D-${String(number).padStart(3, "0")}. Title\n${fields.map((field) => `- ${field}: text\n`).join("")}\n`;
const old = Array.from({ length: 23 }, (_, i) => entry(i + 1, "Date")).join("");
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
const refuses = (expected) => {
  const { status, output } = check();
  assert.equal(status, 1);
  assert.match(output, expected);
};

test("a web script named without its package fails outside web/", () => {
  repo.write("docs/architecture/testing.md", "Run `pnpm check:mocks`.\n");
  refuses(/testing\.md:1: "pnpm check:mocks" is not a script\. Write pnpm --filter web check:mocks/);
});

test("scripts that exist and pnpm's own commands pass", () => {
  repo.write("docs/architecture/testing.md", "`pnpm check`, `pnpm --filter web check:mocks`, `pnpm install`\n");
  repo.write("web/AGENTS.md", "`pnpm check:mocks`\n");
  assert.equal(check().status, 0);
});

for (const command of ["pnpm run gone", "pnpm -r gone", "pnpm -r --workspace-concurrency=1 gone", "pnpm --filter=web gone"]) {
  test(`${command} fails`, () => {
    repo.write("docs/architecture/testing.md", `\`${command}\`\n`);
    refuses(/testing\.md:1: .* is not a script/);
  });
}

test("run, recursive options and other pnpm commands pass", () => {
  repo.write(
    "docs/architecture/testing.md",
    "`pnpm run check`, `pnpm -r check:mocks`, `pnpm --filter=web check:mocks`, `pnpm --filter web <script>`, `pnpm list`, `pnpm update`\n",
  );
  assert.equal(check().status, 0, check().output);
});

test("a new decision needs every field", () => {
  repo.write(LOG, old + entry(24, ...FULL.filter((field) => field !== "Learn")));
  refuses(/D-024 has no "Learn"/);
  repo.write(LOG, old + entry(24, ...FULL));
  assert.equal(check().status, 0);
});

test("a decision number that is used twice fails", () => {
  repo.write(LOG, old + entry(23, ...FULL));
  refuses(/D-023 is out of order/);
});

const SKILL = ".agents/skills/some-skill/SKILL.md";

test("a path in a skill that does not exist fails, with its line", () => {
  repo.write("web/src/ui/field/Field.tsx", "");
  repo.write(SKILL, "See `web/src/ui/field/Field.tsx`.\n\nSee `Field` in `web/src/ui/field/Gone.tsx`.\n");
  const { status, output } = check();
  assert.equal(status, 1);
  assert.match(output, /SKILL\.md:3: "web\/src\/ui\/field\/Gone\.tsx" does not exist/);
  assert.equal(output.match(/does not exist/g).length, 1, output);
});

test("a path in a skill is looked up from the root, web/, api/ and the folder of the file", () => {
  repo.write("web/src/test/render.tsx", "");
  repo.write("api/src/common/http/errorBody.ts", "");
  repo.write("api/src/app.ts", "");
  repo.write(".agents/skills/some-skill/references/forms.md", "");
  repo.write(
    SKILL,
    "`docs/decision-log.md`, `src/test/render`, `src/app.ts:12`, `references/forms.md`, `@/common/http/errorBody.js`, `node web/src/test/render.tsx --help`\n",
  );
  assert.equal(check().status, 0, check().output);
});

test("a missing path without an extension, inside a command or behind the api alias fails", () => {
  repo.write(SKILL, "`web/src/gone/`\n`node scripts/gone.mjs --update`\n`@/common/gone.js`\n");
  const { output } = check();
  for (const line of [1, 2, 3]) assert.match(output, new RegExp(`SKILL\\.md:${line}: ".*gone.*" does not exist`));
});

test("a relative link in a skill must point at a file", () => {
  repo.write(".agents/skills/some-skill/references/forms.md", "[back](../SKILL.md#render)\n");
  repo.write(SKILL, "[forms](references/forms.md#anatomy) [here](#here) [docs](https://example.test/a.md)\n\n[gone](references/gone.md)\n");
  const { output } = check();
  assert.match(output, /SKILL\.md:3: "references\/gone\.md" does not exist/);
  assert.equal(output.match(/does not exist/g).length, 1, output);
});

test("an explicit relative path in inline code starts at the folder of the file", () => {
  repo.write(".agents/skills/some-skill/references/forms.md", "`../SKILL.md`\n");
  repo.write(SKILL, "`./references/forms.md`\n`./references/gone.md`\n");
  const { status, output } = check();
  assert.equal(status, 1);
  assert.match(output, /SKILL\.md:2: "\.\/references\/gone\.md" does not exist/);
  assert.equal(output.match(/does not exist/g).length, 1, output);
});

test("placeholders, globs, packages and their files, routes and code blocks are not repo paths", () => {
  repo.write(
    SKILL,
    "`src/<slice>/queries/gone.ts`, `web/src/**/*.gone.ts`, `hono/cookie`, `@base-ui/react/field`, `/api/gone`, `text/plain`, `dialog/root/DialogRoot.d.ts`, `web/node_modules/.vite`\n```ts\nimport x from 'src/gone.ts';\n```\n",
  );
  assert.equal(check().status, 0, check().output);
});

test("a path in a guide that is not a skill is not checked", () => {
  repo.write("docs/architecture/testing.md", "`web/src/gone.ts`\n");
  assert.equal(check().status, 0);
});
