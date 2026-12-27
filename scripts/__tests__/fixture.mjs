import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";

export const REPO = resolve(import.meta.dirname, "../..");

export const createFixture = (files = {}) => {
  const root = mkdtempSync(join(tmpdir(), "check-"));
  const write = (path, content) => {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), content);
  };
  for (const [path, content] of Object.entries(files)) write(path, content);
  return {
    root,
    write,
    run: (script, ...args) => {
      const { status, stdout, stderr } = spawnSync("node", [join(REPO, "scripts", script), ...args], {
        cwd: root,
        encoding: "utf-8",
        env: Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^(?:GIT_|CI$)/.test(name))),
      });
      return { status, output: stdout + stderr };
    },
    remove: () => rmSync(root, { recursive: true, force: true }),
  };
};
