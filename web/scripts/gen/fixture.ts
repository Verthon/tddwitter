import { stop } from './errors.ts';

export type ZodLike = { _zod: { def: Record<string, any> } };

const stringFormats: Record<string, string> = {
  datetime: '2026-01-01T00:00:00.000Z',
  date: '2026-01-01',
  email: 'user@example.com',
  url: 'https://example.com',
  uuid: '00000000-0000-4000-8000-000000000000',
};

export const defaultValue = (schema: ZodLike, key: string): unknown => {
  const { def } = schema._zod;
  switch (def.type) {
    case 'object':
      return Object.fromEntries(
        Object.entries(def.shape as Record<string, ZodLike>)
          .filter(([, field]) => field._zod.def.type !== 'optional')
          .map(([name, field]) => [name, defaultValue(field, name)]),
      );
    case 'string': {
      if (def.format === undefined) return key;
      const value = stringFormats[def.format];
      if (value === undefined) {
        throw stop(
          `the generator has no fixture default for string format "${def.format}" (${key})`,
        );
      }
      return value;
    }
    case 'number':
      return 1;
    case 'boolean':
      return false;
    case 'array':
      return [];
    case 'nullable':
      return null;
    case 'enum':
      return Object.values(def.entries as Record<string, unknown>)[0];
    case 'literal':
      return (def.values as unknown[])[0];
    default:
      throw stop(
        `the generator has no fixture default for schema type "${def.type}" (${key})`,
      );
  }
};

const identifier = /^[A-Za-z_$][\w$]*$/;

export const objectBody = (value: Record<string, unknown>): string =>
  Object.entries(value)
    .map(
      ([key, field]) =>
        `  ${identifier.test(key) ? key : JSON.stringify(key)}: ${JSON.stringify(field)},`,
    )
    .join('\n');
