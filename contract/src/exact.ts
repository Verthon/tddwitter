import { prettifyError } from "zod/mini";
import type * as z from "zod/mini";

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const extraKeys = (raw: unknown, parsed: unknown, path: string): string[] => {
  if (Array.isArray(raw) && Array.isArray(parsed)) {
    return raw.flatMap((item, index) => extraKeys(item, parsed[index], `${path}[${index}]`));
  }
  if (isRecord(raw) && isRecord(parsed)) {
    return Object.keys(raw).flatMap((key) =>
      Object.hasOwn(parsed, key) ? extraKeys(raw[key], parsed[key], `${path}.${key}`) : [`unknown key ${path}.${key}`],
    );
  }
  return [];
};

export const contractIssues = (schema: z.ZodMiniType, value: unknown): string[] => {
  const result = schema.safeParse(value);
  if (!result.success) return [prettifyError(result.error)];
  return extraKeys(value, result.data, "body");
};
