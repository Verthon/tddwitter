import type { Command } from './command.ts';

export const usage = (command: Command): string =>
  [
    'pnpm gen',
    command.name,
    ...command.args.map((arg) => `<${arg}>`),
    ...(Object.keys(command.flags).length > 0
      ? [
          `(${Object.entries(command.flags)
            .map(([name, flag]) => `--${name} <${flag.value}>`)
            .join(' | ')})`,
        ]
      : []),
  ].join(' ');

export const formatHelp = (command: Command): string =>
  [
    `${command.name}: ${command.summary}`,
    `  usage:    ${usage(command)}`,
    ...command.examples.map((example) => `  example:  ${example}`),
    `  use when: ${command.useWhen}`,
    `  not for:  ${command.notFor.join('; ')}`,
    ...Object.entries(command.flags).map(
      ([name, flag]) => `  --${name} <${flag.value}>  ${flag.help}`,
    ),
  ].join('\n');

export const formatCatalog = (commands: Command[]): string =>
  [
    'Creates the first version of a building block in the project patterns. The files are yours afterwards: edit them freely.',
    '',
    ...commands.flatMap((command) => [formatHelp(command), '']),
    '--dry-run lists the files without writing them. --help after a command shows only that command.',
    'It never overwrites. If the block exists, edit its files.',
    'Every command reads contract/src/endpoints.ts, so add the endpoint and its schemas there first.',
    '"fix:" (exit 1): correct the command or the contract and run it again.',
    '"stop:" (exit 2): no block fits. Write nothing and tell the maintainer the printed line.',
  ].join('\n');
