import type { Context } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import type { CookieOptions } from "hono/utils/cookie";

import { sessionConfig } from "../config/sessionConfig.js";

const COOKIE_OPTIONS = {
  path: "/",
  httpOnly: true,
  secure: true,
  sameSite: "Strict",
} as const satisfies CookieOptions;

export const readSessionCookie = (c: Context): string | undefined =>
  getCookie(c, sessionConfig.cookieName);

export const setSessionCookie = (c: Context, sessionId: string): void =>
  setCookie(c, sessionConfig.cookieName, sessionId, {
    ...COOKIE_OPTIONS,
    maxAge: sessionConfig.maxAgeSeconds,
  });

export const clearSessionCookie = (c: Context): void => {
  deleteCookie(c, sessionConfig.cookieName, COOKIE_OPTIONS);
};
