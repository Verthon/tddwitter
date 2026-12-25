import type { Command } from './command.ts';
import { infiniteQuery } from './commands/infiniteQuery.ts';
import { mutation } from './commands/mutation.ts';
import { query } from './commands/query.ts';

export const commands: Command[] = [query, infiniteQuery, mutation];
