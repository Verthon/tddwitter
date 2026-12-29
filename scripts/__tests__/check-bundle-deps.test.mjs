import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, test } from "node:test";
import { createFixture } from "./fixture.mjs";

const MAP = "dist/static/js/async/page.js.map";
const REACT = "webpack://web/../node_modules/.pnpm/react@19.1.1/node_modules/react/index.js";
const map = (...sources) => JSON.stringify({ version: 3, sources });

let web;
beforeEach(() => {
  web = createFixture({
    "package.json": JSON.stringify({ dependencies: { react: "19.1.1" }, devDependencies: { msw: "3.0.11", "@vitest/browser": "5.1.2" } }),
    [MAP]: map(REACT, "webpack://web/./src/index.tsx", "webpack://web/webpack/runtime/load_script"),
  });
});
afterEach(() => web.remove());

const check = () => web.run("../web/scripts/check-bundle-deps.mjs", web.root);

test("a bundle with only dependencies passes and its source maps are deleted", () => {
  const { status, output } = check();
  assert.equal(status, 0, output);
  assert.match(output, /1 packages, no devDependencies/);
  assert.equal(existsSync(join(web.root, MAP)), false);
});

test("a devDependency in the bundle fails and is named with its version", () => {
  web.write(
    MAP,
    map(
      REACT,
      "webpack://web/../node_modules/.pnpm/msw@3.0.11_typescript@7.0.2/node_modules/msw/lib/http/index.js",
      "webpack://web/../node_modules/.pnpm/@vitest+browser@5.1.2_vite@8.3.8/node_modules/@vitest/browser/dist/client.js",
    ),
  );
  const { status, output } = check();
  assert.equal(status, 1);
  assert.match(output, /^ {2}msw@3\.0\.11$/m);
  assert.match(output, /^ {2}@vitest\/browser@5\.1\.2$/m);
  assert.equal(existsSync(join(web.root, MAP)), false);
});

test("a package that is not in package.json is printed and does not fail", () => {
  web.write(MAP, map(REACT, "webpack://web/../node_modules/.pnpm/@swc+helpers@0.5.18/node_modules/@swc/helpers/esm/_get.js"));
  const { status, output } = check();
  assert.equal(status, 0, output);
  assert.match(output, /Not in package\.json: @swc\/helpers@0\.5\.18/);
});

test("a build without source maps fails, because an empty list would always pass", () => {
  web.write(MAP, map());
  const { status, output } = check();
  assert.equal(status, 1);
  assert.match(output, /cannot see the bundle/);
});
