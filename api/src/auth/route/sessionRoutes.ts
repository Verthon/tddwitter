import { Hono } from "hono";

import { errorBody } from "@/common/http/errorBody.js";
import { readValidBody } from "@/common/http/readValidBody.js";
import { requireJsonContentType } from "@/common/http/requireJsonContentType.js";
import { assertNever } from "@/common/result/Result.js";
import { loginSchema } from "../login/loginSchema.js";
import type { SessionService } from "../session/sessionService.js";
import { createRequireAuth } from "./requireAuth.js";
import { clearSessionCookie, readSessionCookie, setSessionCookie } from "./sessionCookie.js";

type SessionRoutesDeps = {
  sessionService: SessionService;
};

export const createSessionRoutes = ({ sessionService }: SessionRoutesDeps) => {
  const routes = new Hono();

  routes.post("/login", requireJsonContentType, async (c) => {
    const body = await readValidBody(c, loginSchema);
    const result =
      body._tag === "Failure"
        ? body
        : await sessionService.login(body.value, readSessionCookie(c));

    if (result._tag === "Failure") {
      const { error } = result;
      switch (error.type) {
        case "MALFORMED_JSON":
          return c.json(errorBody("MALFORMED_JSON", "Malformed JSON body"), 400);
        case "VALIDATION_ERROR":
          return c.json(errorBody("VALIDATION_FAILED", error.message), 400);
        case "INVALID_CREDENTIALS":
          return c.json(errorBody("INVALID_CREDENTIALS", "Invalid email or password"), 401);
        default:
          return assertNever(error);
      }
    }

    const { account, sessionId } = result.value;
    setSessionCookie(c, sessionId);
    return c.json(account, 200);
  });

  routes.post("/logout", requireJsonContentType, async (c) => {
    await sessionService.logout(readSessionCookie(c));
    clearSessionCookie(c);
    return c.body(null, 204);
  });

  routes.get("/me", createRequireAuth(sessionService), (c) => c.json(c.get("account"), 200));

  return routes;
};
