import type { NotFoundHandler } from "hono";

import { errorBody } from "./errorBody.js";

export const handleNotFound: NotFoundHandler = (c) =>
  c.json(errorBody("NOT_FOUND", "Page not found"), 404);
