import { createHash, randomBytes } from "node:crypto";

import { sessionConfig } from "../config/sessionConfig.js";

export const createSessionId = (): string =>
  randomBytes(sessionConfig.idBytes).toString("base64url");

export const hashSessionId = (sessionId: string): string =>
  createHash("sha256").update(sessionId).digest("hex");
