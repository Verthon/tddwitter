import assert from "node:assert/strict";
import { symlinkSync } from "node:fs";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { REPO, createFixture } from "./fixture.mjs";

const API = ".agents/skills/hono-api/SKILL.md";
const WEB = ".agents/skills/web-browser-tests/SKILL.md";
const block = (code, info = "ts") => `\`\`\`${info}\n${code}\n\`\`\`\n`;

let output;
let repo;
before(() => {
  repo = createFixture({
    [API]:
      "# Api\n\n" +
      block('import { createPostSchema } from "../create/createPostSchema.js";', "ts in=api/src/auth/route") +
      block("setSessionCookie(c, id, MAX_AGE_SECONDS);"),
    [WEB]:
      block("import { endpoints } from '@tddwitter/contract/endpoints';\nimport { mockEndpoint } from 'src/integrations/mockEndpoint';", "tsx") +
      block("mockEndpoint(endpoints.timeline, ({ error }) => error(500, 'boom'));", "tsx") +
      block("mockEndpoint(endpoints.timeline, ({ error }) => error(500, 'INTERNAL_ERROR', 'boom'));\nrender(<LoginPage />);", "tsx"),
  });
  for (const name of ["api", "web"]) {
    repo.write(`${name}/.keep`, "");
    for (const path of ["src", "node_modules", "tsconfig.json", "package.json"]) {
      symlinkSync(join(REPO, name, path), join(repo.root, name, path));
    }
  }
  output = repo.run("check-recipes.mjs").output;
});
after(() => repo.remove());

test("an import of a file that does not exist fails, with its line", () => {
  assert.match(output, /hono-api\/SKILL\.md:4: TS2307 .*createPostSchema/);
});

test("a name that exists nowhere fails", () => {
  assert.match(output, /hono-api\/SKILL\.md:7: "MAX_AGE_SECONDS" is not defined/);
});

test("a call with an old signature fails", () => {
  assert.match(output, /web-browser-tests\/SKILL\.md:6: TS2554/);
});

test("a fragment may leave out names of the app", () => {
  assert.equal(output.match(/SKILL\.md:\d+/g).length, 3, output);
});
