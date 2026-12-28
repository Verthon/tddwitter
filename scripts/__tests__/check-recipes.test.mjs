import assert from "node:assert/strict";
import { existsSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { REPO, createFixture } from "./fixture.mjs";

const API = ".agents/skills/hono-api/SKILL.md";
const WEB = ".agents/skills/web-browser-tests/SKILL.md";
const block = (code, info = "ts") => `\`\`\`${info}\n${code}\n\`\`\`\n`;

const createRepo = (files) => {
  const repo = createFixture(files);
  for (const name of ["api", "web"]) {
    repo.write(`${name}/.keep`, "");
    for (const path of ["src", "node_modules", "tsconfig.json", "package.json"]) {
      const target = join(repo.root, name, path);
      if (!existsSync(target)) symlinkSync(join(REPO, name, path), target);
    }
  }
  return repo;
};
const checkOnce = (files) => {
  const repo = createRepo(files);
  try {
    return repo.run("check-recipes.mjs");
  } finally {
    repo.remove();
  }
};

let output;
let status;
let repo;
before(() => {
  repo = createRepo({
    [API]:
      "# Api\n\n" +
      block('import { createPostSchema } from "../create/createPostSchema.js";', "ts in=api/src/auth/route") +
      block("setSessionCookie(c, id, MAX_AGE_SECONDS);"),
    [WEB]:
      block("import { endpoints } from '@tddwitter/contract/endpoints';\nimport { mockEndpoint } from 'src/integrations/mockEndpoint';", "tsx") +
      block("mockEndpoint(endpoints.timeline, ({ error }) => error(500, 'boom'));", "tsx") +
      block("mockEndpoint(endpoints.timeline, ({ error }) => error(500, 'INTERNAL_ERROR', 'boom'));\nrender(<LoginPage />);", "tsx"),
  });
  ({ status, output } = repo.run("check-recipes.mjs"));
});
after(() => repo.remove());

test("a recipe that does not match the code stops the check", () => assert.equal(status, 1));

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

test("valid recipes pass: generics in ts, and relative imports from two folders", () => {
  const result = checkOnce({
    [API]:
      block("const same = <T>(value: T) => value;\nsame(1);") +
      block('import { errorBody } from "./errorBody.js";\nerrorBody("UNAUTHENTICATED", "x");', "ts in=api/src/common/http") +
      block('import { sessionConfig } from "./sessionConfig.js";\nsessionConfig.cookieName;', "ts in=api/src/auth/config"),
  });
  assert.equal(result.status, 0, result.output);
});

test("a type-only import used as a value and a longer fence are both checked", () => {
  const result = checkOnce({
    [API]:
      block('import type { Hono } from "hono";\nnew Hono();') +
      "````ts\nconst count: number = 'text';\n````\n",
  });
  assert.equal(result.status, 1);
  assert.match(result.output, /SKILL\.md:3: TS1361/);
  assert.match(result.output, /SKILL\.md:6: TS2322/);
});

test("a folder outside the package fails and nothing is written there", () => {
  const files = { [API]: block("const a = 1;", "ts in=api/../../outside") };
  const outside = createRepo(files);
  try {
    const result = outside.run("check-recipes.mjs");
    assert.equal(result.status, 1);
    assert.match(result.output, /SKILL\.md:1: in=api\/\.\.\/\.\.\/outside is not a folder in api\//);
    assert.equal(existsSync(join(outside.root, "../outside")), false);
  } finally {
    outside.remove();
  }
});

test("a screenshot folder named after its spec file is not read as code", () => {
  const result = checkOnce({
    "api/src/__screenshots__/Login.browser.spec.tsx/failed.png": "",
    [API]: block("const one = 1;\none.toFixed();"),
  });
  assert.equal(result.status, 0, result.output);
});
