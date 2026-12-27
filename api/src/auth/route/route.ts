import { Hono } from "hono";

import { errorBody } from "@/common/http/errorBody.js";
import { readValidBody } from "@/common/http/readValidBody.js";
import { assertNever } from "@/common/result/Result.js";
import type { createRegisterService } from "../register/registerService.js";
import { registerSchema } from "../register/registerValidation.js";

export const createAuthRoutes = (
  registerService: ReturnType<typeof createRegisterService>,
) => {
  const authRoutes = new Hono();

  authRoutes.post("/register", async (c) => {
    const body = await readValidBody(c, registerSchema);
    const result =
      body._tag === "Failure" ? body : await registerService.register(body.value);

    if (result._tag === "Failure") {
      const { error } = result;
      switch (error.type) {
        case "MALFORMED_JSON":
          return c.json(errorBody("MALFORMED_JSON", "Malformed JSON body"), 400);
        case "DUPLICATE_EMAIL":
          return c.json(errorBody("EMAIL_TAKEN", "Email already exists"), 409);
        case "VALIDATION_ERROR":
          return c.json(errorBody("VALIDATION_FAILED", error.message), 400);
        default:
          return assertNever(error);
      }
    }

    const { id, email } = result.value;
    return c.json({ id, email }, 201);
  });

  return authRoutes;
};
