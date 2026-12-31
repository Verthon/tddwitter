import * as z from "zod/mini";

export const accountSchema = z.object({
  id: z.int(),
  username: z.string(),
  email: z.string(),
});

export const registerRequestSchema = z.object({
  username: z.string(),
  email: z.string(),
  password: z.string(),
});

export const loginRequestSchema = z.object({
  email: z.string(),
  password: z.string(),
});

export const errorCodeSchema = z.enum([
  "EMAIL_TAKEN",
  "USERNAME_TAKEN",
  "INVALID_CREDENTIALS",
  "UNAUTHENTICATED",
  "VALIDATION_FAILED",
  "MALFORMED_JSON",
  "NOT_FOUND",
  "INTERNAL_ERROR",
]);

export const errorBodySchema = z.object({
  error: z.object({ code: errorCodeSchema, en: z.string() }),
});

export type Account = z.infer<typeof accountSchema>;
export type RegisterRequest = z.infer<typeof registerRequestSchema>;
export type RegisterResponse = Account;
export type LoginRequest = z.infer<typeof loginRequestSchema>;
export type LoginResponse = Account;
export type MeResponse = Account;
export type ErrorCode = z.infer<typeof errorCodeSchema>;
export type ErrorBody = z.infer<typeof errorBodySchema>;
