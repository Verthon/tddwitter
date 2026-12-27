const SECOND = 1;
const DAY = 24 * 60 * 60 * SECOND;

export const sessionConfig = {
  cookieName: "__Host-session",
  maxAgeSeconds: 90 * DAY,
  idleTimeoutSeconds: 30 * DAY,
  recordUseAfterSeconds: DAY,
  idBytes: 32,
} as const;
