import { spawnSync } from "node:child_process";
import { globSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

const root = resolve(process.argv[2] ?? ".");
const API_SKILLS = /^\.agents\/skills\/hono-api\//;
const FENCE = /^(`{3,})(\w*)[ \t]*([^`]*)$/;
const RELATIVE_SPECIFIER = /(["'])(\.\.?\/[^"']+)\1/;
const IMPORT = /^import\s[^;]*?from\s+["'][^"']+["'];|^import\s+["'][^"']+["'];/gm;
const UNKNOWN_NAME = /^(?:Cannot find name|No value exists in scope for the shorthand property|Cannot find namespace) '([^']+)'/;
const PLACEHOLDERS = new Set(["WEB_ORIGIN", "logout"]);

const blocksOf = (text) => {
  const blocks = [];
  let open;
  text.split("\n").forEach((line, i) => {
    const fence = line.match(FENCE);
    if (!open && fence) {
      open = { ticks: fence[1].length, lang: fence[2], folder: fence[3].match(/\bin=(\S+)/)?.[1], line: i + 2, lines: [] };
    } else if (open && fence && fence[1].length >= open.ticks && !fence[2] && !fence[3]) {
      if (/^tsx?$/.test(open.lang)) blocks.push(open);
      open = undefined;
    } else {
      open?.lines.push(line);
    }
  });
  return blocks;
};

const fromFolder = (statement, from, to) =>
  statement.replace(RELATIVE_SPECIFIER, (_, quote, path) => {
    const moved = relative(to, join(from, path));
    return `${quote}${moved.startsWith(".") ? moved : `./${moved}`}${quote}`;
  });

const toSource = (blocks, folder) => {
  const imports = new Map();
  const body = [];
  for (const block of blocks) {
    const code = block.lines.join("\n").replaceAll(IMPORT, (statement, offset, whole) => {
      const line = block.line + whole.slice(0, offset).split("\n").length - 1;
      const moved = fromFolder(statement, block.folder ?? folder, folder);
      if (!imports.has(moved)) imports.set(moved, line);
      return statement.replaceAll(/[^\n]/g, "");
    });
    const isMarkup = code.trimStart().startsWith("<");
    body.push({ text: isMarkup ? "await (async () => { void (<>" : "await (async () => {", line: block.line });
    code.split("\n").forEach((text, i) => body.push({ text: text.replace(/^export (?=const|type|function|async)/, ""), line: block.line + i }));
    if (isMarkup) body.push({ text: "</>);", line: block.line });
  }
  for (const _ of blocks) body.push({ text: "})();" });
  const head = [...imports].flatMap(([statement, line]) => statement.split("\n").map((text, i) => ({ text, line: line + i })));
  return [...head, ...body, { text: "export {};" }];
};

const wordsOf = (name) =>
  new Set(
    globSync(`${name}/src/**/*.{ts,tsx}`, { cwd: root })
      .filter((path) => statSync(join(root, path)).isFile())
      .flatMap((path) => readFileSync(join(root, path), "utf-8").match(/[A-Za-z_$][\w$]*/g) ?? []),
  );

const isInside = (name, folder) => !/^\.\.(?:\/|$)/.test(relative(name, folder)) && !folder.startsWith("/");

const checkPackage = (name, files) => {
  const outside = files.flatMap((path) =>
    blocksOf(readFileSync(join(root, path), "utf-8"))
      .filter(({ folder }) => folder && !isInside(name, folder))
      .map(({ folder, line }) => `${path}:${line - 1}: in=${folder} is not a folder in ${name}/`),
  );
  if (outside.length > 0) return outside;
  const words = wordsOf(name);
  const dir = join(root, name, "node_modules", `.recipes-${process.pid}`);
  mkdirSync(dir, { recursive: true });
  try {
    const recipes = files.map((path, i) => {
      const blocks = blocksOf(readFileSync(join(root, path), "utf-8"));
      const folder = blocks.find((block) => block.folder)?.folder ?? `${name}/src`;
      const lines = toSource(blocks, folder);
      const extension = blocks.every(({ lang }) => lang === "ts") ? "ts" : "tsx";
      const file = join(relative(name, folder), `recipe${i}.${extension}`);
      mkdirSync(dirname(join(dir, file)), { recursive: true });
      writeFileSync(join(dir, file), lines.map(({ text }) => text).join("\n"));
      return { path, file, lines };
    });
    writeFileSync(
      join(dir, "tsconfig.json"),
      JSON.stringify({
        extends: "../../tsconfig.json",
        compilerOptions: {
          noEmit: true,
          noImplicitAny: false,
          noUnusedLocals: false,
          noUnusedParameters: false,
          rootDirs: [".", "../.."],
        },
        files: recipes.map(({ file }) => file),
        include: [],
        exclude: [],
      }),
    );
    const { stdout, stderr, status, error } = spawnSync(
      join(root, name, "node_modules/.bin/tsc"),
      ["-p", dir, "--pretty", "false"],
      { encoding: "utf-8", cwd: dir },
    );
    if (error) throw error;
    let known = 0;
    const errors = [];
    for (const line of stdout.split("\n")) {
      const match = line.match(/recipe(\d+)\.tsx?\((\d+),\d+\): error (TS\d+): (.*)$/);
      if (!match) {
        if (/error TS/.test(line)) errors.push(line);
        continue;
      }
      known++;
      const [, index, at, code, message] = match;
      const recipe = recipes[index];
      const where = `${recipe.path}:${recipe.lines[at - 1]?.line ?? "?"}`;
      const unknown = message.match(UNKNOWN_NAME)?.[1];
      if (!unknown) errors.push(`${where}: ${code} ${message}`);
      else if (!words.has(unknown) && !PLACEHOLDERS.has(unknown)) errors.push(`${where}: "${unknown}" is not defined in this file and is not in ${name}/src`);
    }
    if (status !== 0 && known === 0 && errors.length === 0) errors.push(`${name}: tsc failed\n${stdout}${stderr}`);
    return errors;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
};

const files = globSync(".agents/skills/**/*.md", { cwd: root })
  .sort()
  .filter((path) => blocksOf(readFileSync(join(root, path), "utf-8")).length > 0);
const api = files.filter((path) => API_SKILLS.test(path));
const web = files.filter((path) => !API_SKILLS.test(path));

const errors = [...(api.length ? checkPackage("api", api) : []), ...(web.length ? checkPackage("web", web) : [])];

if (errors.length > 0) {
  console.error(errors.join("\n"));
  console.error("A recipe in a skill no longer matches the code. Rule: docs/architecture/agent-context.md");
  process.exit(1);
}
console.log(`Recipes OK (${files.length} files)`);
