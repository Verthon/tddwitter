import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { registerHooks } from "node:module";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

registerHooks({
  resolve(specifier, context, next) {
    try {
      return next(specifier, context);
    } catch (error) {
      if (specifier.startsWith(".") && specifier.endsWith(".js")) {
        return next(`${specifier.slice(0, -3)}.ts`, context);
      }
      throw error;
    }
  },
});

const root = process.argv[2] ?? ".";
const SPECS_DIR = join(root, "docs/specs");
const KNOWN_PATH = join(SPECS_DIR, "mock-first-known.json");
const STATUS = /^Status:\s*(draft|locked|done)\s*$/m;
const MOCK_FIRST = /^Mock-first:\s*(.+?)\s*$/m;

const { endpoints } = await import(pathToFileURL(join(root, "contract/src/endpoints.ts")).href);
const mockFirst = Object.entries(endpoints)
  .filter(([, endpoint]) => endpoint.mockFirst === true)
  .map(([name]) => name);

const covered = new Map();
for (const name of readdirSync(SPECS_DIR).filter((file) => file.endsWith(".md") && file !== "README.md")) {
  const text = readFileSync(join(SPECS_DIR, name), "utf-8");
  const status = text.match(STATUS)?.[1];
  const listed = text.match(MOCK_FIRST)?.[1].split(",").map((item) => item.trim()).filter(Boolean) ?? [];
  for (const endpoint of listed) {
    if (!(endpoint in endpoints)) {
      console.error(`docs/specs/${name}: Mock-first names "${endpoint}", which is not in contract/src/endpoints.ts`);
      process.exitCode = 1;
    }
    if (status === "locked" || status === "done") covered.set(endpoint, name);
  }
}

const known = existsSync(KNOWN_PATH) ? JSON.parse(readFileSync(KNOWN_PATH, "utf-8")).endpoints : [];
const errors = [];
const baseline = spawnSync("git", ["show", "origin/main:docs/specs/mock-first-known.json"], {
  cwd: root,
  encoding: "utf-8",
});
if (baseline.status === 0) {
  const before = JSON.parse(baseline.stdout).endpoints;
  for (const endpoint of known.filter((name) => !before.includes(name))) {
    errors.push(`docs/specs/mock-first-known.json: "${endpoint}" is new. The list only shrinks: write a spec for the endpoint`);
  }
} else if (process.env.CI) {
  errors.push(`docs/specs/mock-first-known.json: cannot read the version on main to compare with. ${baseline.stderr.trim()}`);
} else {
  console.warn("docs/specs/mock-first-known.json: not compared with main, because origin/main cannot be read here. CI compares it");
}
for (const endpoint of mockFirst) {
  if (covered.has(endpoint) || known.includes(endpoint)) continue;
  errors.push(
    `contract/src/endpoints.ts: "${endpoint}" is mockFirst but no locked or done spec names it. Write a short spec (docs/specs/README.md, "Web-only features (mock-first)") with "Mock-first: ${endpoint}" under Status and locked browser acceptance tests, and ask the maintainer to lock it.`,
  );
}
for (const endpoint of known) {
  if (!mockFirst.includes(endpoint)) {
    errors.push(`docs/specs/mock-first-known.json: "${endpoint}" is no longer mockFirst; remove it from the list`);
  } else if (covered.has(endpoint)) {
    errors.push(`docs/specs/mock-first-known.json: "${endpoint}" is covered by docs/specs/${covered.get(endpoint)}; remove it from the list`);
  }
}

if (errors.length > 0 || process.exitCode === 1) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log(`Mock-first OK (${mockFirst.length} endpoints, ${covered.size} covered by specs, ${known.length} known from before the rule)`);
