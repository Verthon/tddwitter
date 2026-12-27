import { parseArgs } from 'node:util';
import type { NewFile, Output, Project } from './command.ts';
import { commands } from './commands.ts';
import { GenError, choices, fix } from './errors.ts';
import { formatCatalog, formatHelp, usage } from './help.ts';
import {
  formatFiles,
  openProject,
  removeFile,
  webRoot,
  writeNew,
} from './project.ts';

const exists = (name: string, path: string): GenError =>
  fix(
    `\`${name}\` already exists in web/${path}. It is normal code: edit it there. Nothing was overwritten.`,
  );

const refuseExisting = (output: Output, project: Project): void => {
  for (const file of output.files) {
    if (file.shared) continue;
    const found = project.has(file.path)
      ? file.path
      : project.findExport(output.owner, file.name);
    if (found) throw exists(file.name, found);
  }
  const service = project.findService(output.endpoint);
  if (service) {
    throw fix(
      `web/${service} already calls "${output.endpoint}". One endpoint has one slice: use its block there, and export what another slice needs through that slice's public/ folder. Nothing was written.`,
    );
  }
};

const read = (argv: string[]) => {
  const name = argv.find((arg) => !arg.startsWith('-'));
  const command = commands.find((item) => item.name === name);
  if (name !== undefined && !command) {
    throw fix(
      `unknown command "${name}" (${choices(
        name,
        commands.map((item) => item.name),
      )}). Run pnpm gen to see them.`,
    );
  }
  const valueFlags = ['root', ...Object.keys(command?.flags ?? {})];
  const known = [...valueFlags, 'dry-run', 'help'];
  const { values, positionals, tokens } = parseArgs({
    args: argv,
    strict: false,
    tokens: true,
    allowPositionals: true,
    options: {
      'dry-run': { type: 'boolean' },
      help: { type: 'boolean', short: 'h' },
      ...Object.fromEntries(
        valueFlags.map((flag) => [
          flag,
          { type: 'string' as const, multiple: true },
        ]),
      ),
    },
  });
  for (const token of tokens) {
    if (token.kind !== 'option') continue;
    if (!known.includes(token.name)) {
      throw fix(
        `unknown flag ${token.rawName}${command ? ` for ${command.name}` : ''} (${choices(
          token.name,
          known.filter((flag) => flag !== 'root'),
        )})`,
      );
    }
    if (
      valueFlags.includes(token.name) &&
      (!token.value || token.value.startsWith('-'))
    ) {
      throw fix(
        `${token.rawName} needs a value${command ? `: ${usage(command)}` : ''}`,
      );
    }
  }
  return { command, args: positionals.slice(1), values };
};

const run = async (argv: string[]): Promise<void> => {
  const { command, args, values } = read(argv);
  if (!command) {
    console.log(formatCatalog(commands));
    return;
  }
  if (values.help || args.length === 0) {
    console.log(formatHelp(command));
    return;
  }
  if (args.length !== command.args.length) {
    throw fix(`usage: ${usage(command)}`);
  }

  const root = (values.root as string[] | undefined)?.[0] ?? webRoot;
  const project = openProject(root);
  const output = await command.create(
    {
      args,
      flags: Object.fromEntries(
        Object.keys(command.flags).map((flag) => [
          flag,
          (values[flag] as string[] | undefined) ?? [],
        ]),
      ),
    },
    project,
  );
  refuseExisting(output, project);

  const missing = output.files.filter((file) => !project.has(file.path));
  if (values['dry-run']) {
    for (const file of missing) console.log(`would create web/${file.path}`);
    console.log(`dry run: ${missing.length} files, nothing written`);
    return;
  }
  const created: NewFile[] = [];
  for (const file of formatFiles(missing)) {
    if (writeNew(root, file)) created.push(file);
    else if (!file.shared) throw exists(file.name, file.path);
  }
  const rival = project.findService(
    output.endpoint,
    created.map((file) => file.path),
  );
  if (rival) {
    for (const file of created) if (!file.shared) removeFile(root, file);
    throw fix(
      `another pnpm gen run created web/${rival} for "${output.endpoint}" at the same time. One endpoint has one slice, so this run removed its block. Pick the slice, then run one command at a time.`,
    );
  }
  for (const file of created) console.log(`created web/${file.path}`);
  console.log(
    [
      '',
      'Next:',
      ...output.next.map((line) => `- ${line}`),
      '- Edit the new files until they do what the task needs, then run pnpm check.',
    ].join('\n'),
  );
};

const argv = process.argv.slice(2);
try {
  await run(argv);
} catch (error) {
  if (!(error instanceof GenError)) throw error;
  console.error(`${error.kind}: ${error.message}`);
  if (error.kind === 'stop') {
    console.error(
      `Tell the maintainer: "pnpm gen ${argv.join(' ')}" stopped: ${error.message}`,
    );
  }
  process.exitCode = error.kind === 'stop' ? 2 : 1;
}
