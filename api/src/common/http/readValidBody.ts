import type { Context } from "hono";
import type { z } from "zod";

import { failure, success, type Result } from "@/common/result/Result.js";
import { readJsonBody, type MalformedJson } from "./readJsonBody.js";

export type ValidationError = { type: "VALIDATION_ERROR"; message: string };

export const readValidBody = async <Input>(
  c: Context,
  schema: z.ZodType<Input>,
): Promise<Result<Input, MalformedJson | ValidationError>> => {
  const body = await readJsonBody(c);
  if (body._tag === "Failure") {
    return body;
  }

  const parsed = schema.safeParse(body.value);
  if (!parsed.success) {
    return failure({
      type: "VALIDATION_ERROR" as const,
      message: parsed.error.issues[0]?.message ?? parsed.error.message,
    });
  }
  return success(parsed.data);
};
