import { createMiddleware } from "hono/factory";

import { errorBody } from "@/common/http/errorBody.js";
import { assertNever } from "@/common/result/Result.js";
import type { SessionService, SignedInAccount } from "../session/sessionService.js";
import { readSessionCookie } from "./sessionCookie.js";

export type AuthEnv = { Variables: { account: SignedInAccount } };

export const createRequireAuth = (sessionService: SessionService) =>
  createMiddleware<AuthEnv>(async (c, next) => {
    const result = await sessionService.authenticate(readSessionCookie(c));
    if (result._tag === "Failure") {
      const { type } = result.error;
      switch (type) {
        case "INVALID_SESSION":
          return c.json(errorBody("UNAUTHENTICATED", "Unauthorized"), 401);
        default:
          return assertNever(type);
      }
    }
    c.set("account", result.value);
    await next();
  });
