import { Hono } from "hono";

import { errorBody } from "@/common/http/errorBody.js";
import { readValidBody } from "@/common/http/readValidBody.js";
import { requireJsonContentType } from "@/common/http/requireJsonContentType.js";
import { assertNever } from "@/common/result/Result.js";
import type { createRegisterService } from "../register/registerService.js";
import { registerSchema } from "../register/registerValidation.js";
import type { SessionService } from "../session/sessionService.js";
import { readSessionCookie, setSessionCookie } from "./sessionCookie.js";

type AuthRoutesDeps = {
  registerService: ReturnType<typeof createRegisterService>;
  sessionService: SessionService;
};

export const createAuthRoutes = ({ registerService, sessionService }: AuthRoutesDeps) => {
  const authRoutes = new Hono();

  authRoutes.post("/register", requireJsonContentType, async (c) => {
    const body = await readValidBody(c, registerSchema);
    const result =
      body._tag === "Failure" ? body : await registerService.register(body.value);

    if (result._tag === "Failure") {
      const { error } = result;
      switch (error.type) {
        case "MALFORMED_JSON":
          return c.json(errorBody("MALFORMED_JSON", "Malformed JSON body"), 400);
        case "DUPLICATE_USERNAME":
          return c.json(errorBody("USERNAME_TAKEN", "Username already exists"), 409);
        case "DUPLICATE_EMAIL":
          return c.json(errorBody("EMAIL_TAKEN", "Email already exists"), 409);
        case "VALIDATION_ERROR":
          return c.json(errorBody("VALIDATION_FAILED", error.message), 400);
        default:
          return assertNever(error);
      }
    }

    const { id, username, email } = result.value;
    setSessionCookie(c, await sessionService.startSession(id, readSessionCookie(c)));
    return c.json({ id, username, email }, 201);
  });

  return authRoutes;
};
