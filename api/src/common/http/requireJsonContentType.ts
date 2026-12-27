import { createMiddleware } from "hono/factory";

import { errorBody } from "./errorBody.js";

const JSON_MEDIA_TYPE = "application/json";

export const requireJsonContentType = createMiddleware(async (c, next) => {
  const mediaType = c.req.header("Content-Type")?.split(";")[0]?.trim().toLowerCase();
  if (mediaType !== JSON_MEDIA_TYPE) {
    return c.json(errorBody("MALFORMED_JSON", "Malformed JSON body"), 400);
  }
  await next();
});
