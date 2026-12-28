import { globSync, readFileSync, statSync } from "node:fs";
import { basename } from "node:path";

const skip = /(^|\/)(node_modules|dist|public-mock)\//;
const list = (pattern) => globSync(pattern).filter((path) => !skip.test(path) && statSync(path).isFile());
const errors = [];

for (const path of list("web/src/**/*.{spec,test}.{ts,tsx}")) {
  if (!/\.unit\.spec\.ts$|\.browser\.spec\.tsx?$/.test(path)) {
    errors.push(`${path}: vitest never runs this file. Rename it to *.unit.spec.ts or *.browser.spec.ts(x)`);
  }
}
for (const path of list("api/src/**/*.test.{ts,tsx}")) {
  errors.push(`${path}: rename it to *.spec.ts`);
}
for (const path of list("web/src/**/index.{ts,tsx}")) {
  if (path !== "web/src/index.tsx") errors.push(`${path}: no barrel files. Import from the defining file`);
}
for (const path of list("{api,web,contract}/src/**/*.{ts,tsx}")) {
  readFileSync(path, "utf-8").split("\n").forEach((line, i) => {
    if (/(?:oxlint|eslint)-disable/.test(line)) {
      errors.push(`${path}:${i + 1}: remove the disable comment and fix the code. If the rule is wrong here, stop and tell the maintainer`);
    }
    if (/new Error\(\s*["'`](?:not implemented|todo)/i.test(line)) {
      errors.push(`${path}:${i + 1}: stub left in the code. Implement it, or stop and report what is missing`);
    }
  });
}

const patterns = [
  {
    pattern: /new URL\([^)]*import\.meta\.url\s*\)\.pathname/,
    message: "a path with a space breaks. Use fileURLToPath(new URL(..., import.meta.url))",
  },
  {
    pattern: /\.\.\.process\.env\b/,
    message: "the child process inherits every variable, for example DATABASE_URL. Pass only the ones it needs",
  },
  {
    pattern: /\bdelay\(\s*["'`]infinite["'`]\s*\)/,
    message: "worker.stop() waits for this request forever. Hold the reply with untilTestEnds() from src/test/heldResponses",
  },
];
for (const path of list("{scripts,api,web,contract}/**/*.{ts,tsx,mjs,mts}")) {
  const text = readFileSync(path, "utf-8");
  for (const { pattern, message } of patterns) {
    for (const match of text.matchAll(new RegExp(pattern, "g"))) {
      errors.push(`${path}:${text.slice(0, match.index).split("\n").length}: ${message}`);
    }
  }
}

if (errors.length > 0) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log("Escapes OK");
