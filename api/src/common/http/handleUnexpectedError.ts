import type { ErrorHandler } from "hono";
import { HTTPException } from "hono/http-exception";

import { errorBody } from "./errorBody.js";

export const handleUnexpectedError: ErrorHandler = (error, c) => {
  if (error instanceof HTTPException) {
    return error.getResponse();
  }

  console.error(error);
  return c.json(errorBody("INTERNAL_ERROR", "Something went wrong"), 500);
};
