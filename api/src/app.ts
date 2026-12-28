import { Hono } from "hono";

import { handleNotFound } from "./common/http/handleNotFound.js";
import { handleUnexpectedError } from "./common/http/handleUnexpectedError.js";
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
};

const AUTH_MOUNT_PATH = "/api/auth";

export const createApp = ({ registerService, sessionService, timelineService }: AppDeps) => {
  const app = new Hono();

  app.onError(handleUnexpectedError);
  app.notFound(handleNotFound);

  app.get("/api/health", (c) => c.json({ status: "ok" }));

  app.route(AUTH_MOUNT_PATH, createAuthRoutes({ registerService, sessionService }));
  app.route(AUTH_MOUNT_PATH, createSessionRoutes({ sessionService }));
  app.route("/api/timeline", createTimelineRoutes({ timelineService }));

  return app;
};
