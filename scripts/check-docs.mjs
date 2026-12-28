import { existsSync, globSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";

const root = process.argv[2] ?? ".";
const read = (path) => readFileSync(join(root, path), "utf-8");
const scriptsOf = (dir) => new Set(Object.keys(JSON.parse(read(join(dir, "package.json"))).scripts ?? {}));

const PACKAGES = ["api", "web", "contract"];
const scripts = { root: scriptsOf("."), ...Object.fromEntries(PACKAGES.map((name) => [name, scriptsOf(name)])) };
const PNPM_COMMANDS = new Set(
  "add approve-builds audit config create dedupe deploy dlx exec fetch i import init install link list ls outdated pack patch prune publish rebuild remove rm run store unlink up update view why".split(" "),
);
const COMMAND = /\bpnpm((?:[ \t]+(?:(?:--filter|-F)(?:[ \t]+|=)\S+|(?!--filter|-F)--?[a-z][\w-]*(?:=\S+)?))*)[ \t]+(run[ \t]+)?([a-z][\w:-]*)/g;
const FILTER = /(?:--filter|-F)(?:[ \t]+|=)(\S+)/;
const RECURSIVE = /(?:^|\s)(?:-r|--recursive)(?=\s|$)/;
const CODE = /```[^\n]*\n([\s\S]*?)```|`([^`\n]+)`/g;

const SKILLS = ".agents/skills/";
const LINK = /\]\(([^)\s]+)\)/g;
const EXTERNAL_LINK = /^(?:[a-z][a-z+.-]*:|#)/i;
const PLACEHOLDER = /[<>*{}…]/;
const PLAIN_PATH = /^(?:@\/)?[\w.-]+(?:\/[\w.-]+)+\/?$/;
const REPO_FOLDER = /^(?:\.agents|\.claude|\.github|api|contract|docs|references|scripts|src|web)\//;
const API_ALIAS = /^@\//;
const RELATIVE = /^\.\.?\//;
const INSTALLED = /(?:^|\/)node_modules\//;
const SOURCES = ["", ".ts", ".tsx"];

const isRepoPath = (word) => PLAIN_PATH.test(word) && !INSTALLED.test(word) && (REPO_FOLDER.test(word) || API_ALIAS.test(word) || RELATIVE.test(word));

const existsFrom = (folders, path) =>
  folders.some((folder) => SOURCES.some((extension) => existsSync(join(root, folder, path + extension))));

const existsInRepo = (word, folder) => {
  if (API_ALIAS.test(word)) return existsFrom(["api/src"], word.replace(API_ALIAS, "").replace(/\.js$/, ".ts"));
  return existsFrom(RELATIVE.test(word) ? [folder] : [".", "web", "api", folder], word);
};

const missingPaths = (path, text) => {
  const folder = dirname(path);
  const words = [...text.matchAll(CODE)]
    .filter(([, , inline]) => inline)
    .flatMap(({ 2: inline, index }) => inline.split(/\s+/).map((word) => ({ word: word.replace(/(?::\d+|#.*)$/, ""), index })))
    .filter(({ word }) => isRepoPath(word) && !existsInRepo(word, folder));
  const prose = text.replaceAll(CODE, (code) => code.replaceAll(/[^\n]/g, " "));
  const links = [...prose.matchAll(LINK)]
    .map(({ 1: target, index }) => ({ word: target.replace(/#.*$/, ""), target, index }))
    .filter(({ target, word }) => !EXTERNAL_LINK.test(target) && !PLACEHOLDER.test(target) && !existsSync(join(root, folder, word)));
  return [...words, ...links];
};

const errors = [];
const lineAt = (text, index) => text.slice(0, index).split("\n").length;

const guides = globSync(
  ["*.md", "api/*.md", "web/*.md", ".agents/skills/**/*.md", ".claude/agents/*.md", "docs/architecture/**/*.md", "docs/specs/README.md"],
  { cwd: root },
).sort();

for (const path of guides) {
  const text = read(path);
  if (path.startsWith(SKILLS)) {
    for (const { word, index } of missingPaths(path, text)) {
      errors.push(`${path}:${lineAt(text, index)}: "${word}" does not exist. Rule: docs/architecture/agent-context.md`);
    }
  }
  const home = PACKAGES.find((name) => path.startsWith(`${name}/`));
  for (const code of text.matchAll(CODE)) {
    for (const command of code[0].matchAll(COMMAND)) {
      const [, options, run, script] = command;
      if (!run && PNPM_COMMANDS.has(script)) continue;
      const target = options.match(FILTER)?.[1];
      if (target && !(target in scripts)) continue;
      const everywhere = RECURSIVE.test(options) ? PACKAGES : [];
      const allowed = target ? [target] : ["root", ...(home ? [home] : []), ...everywhere];
      if (allowed.some((name) => scripts[name].has(script))) continue;
      const owner = PACKAGES.find((name) => scripts[name].has(script));
      const hint = !target && owner ? `. Write pnpm --filter ${owner} ${script}` : "";
      errors.push(`${path}:${lineAt(text, code.index + command.index)}: "${command[0]}" is not a script${hint}`);
    }
  }
}

const LOG = "docs/decision-log.md";
const FIRST_CHECKED = 24;
const FIELDS = ["Date", "Decided by", "What", "Why", "Rejected", "Overturn if", "Learn"];
const log = read(LOG);
const entries = [...log.matchAll(/^## D-(\d{3})\. .+$/gm)].filter(([, number]) => number !== "000");
entries.forEach((entry, i) => {
  const number = Number(entry[1]);
  const at = `${LOG}:${lineAt(log, entry.index)}`;
  if (number !== i + 1) errors.push(`${at}: D-${entry[1]} is out of order, expected D-${String(i + 1).padStart(3, "0")}`);
  if (number < FIRST_CHECKED) return;
  const body = log.slice(entry.index, entries[i + 1]?.index);
  for (const field of FIELDS) {
    if (!new RegExp(`^- ${field}: *\\S`, "m").test(body)) errors.push(`${at}: D-${entry[1]} has no "${field}". Write "not recorded" if nobody said it`);
  }
});

if (errors.length > 0) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log(`Docs OK (${guides.length} guides, ${entries.length} decisions)`);
