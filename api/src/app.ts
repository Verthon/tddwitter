import { Hono } from "hono";

import { handleNotFound } from "./common/http/handleNotFound.js";
import { handleUnexpectedError } from "./common/http/handleUnexpectedError.js";
import { authConfig } from "./auth/config/jwt.js";
import type { createRegisterService } from "./auth/register/registerService.js";
import { createAuthRoutes } from "./auth/route/route.js";
import { createSessionRoutes } from "./auth/route/sessionRoutes.js";
import type { SessionService } from "./auth/session/sessionService.js";
import type { createTimelineService } from "./timeline/list/timelineService.js";
import { createTimelineRoutes } from "./timeline/route/route.js";

type AppDeps = {
  registerService: ReturnType<typeof createRegisterService>;
  sessionService: SessionService;
  timelineService: ReturnType<typeof createTimelineService>;
  jwtSecret: string;
};

const AUTH_MOUNT_PATH = authConfig.refreshTokenCookiePath;

export const createApp = ({ registerService, sessionService, timelineService, jwtSecret }: AppDeps) => {
  const app = new Hono();

  app.onError(handleUnexpectedError);
  app.notFound(handleNotFound);

  app.get("/api/health", (c) => c.json({ status: "ok" }));

  app.route(AUTH_MOUNT_PATH, createAuthRoutes(registerService));
  app.route(AUTH_MOUNT_PATH, createSessionRoutes({ sessionService, jwtSecret }));
  app.route("/api/timeline", createTimelineRoutes({ timelineService }));

  return app;
};
