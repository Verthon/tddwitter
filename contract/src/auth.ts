import * as z from "zod/mini";

export const accountSchema = z.object({
  id: z.int(),
  email: z.string(),
});

export const registerRequestSchema = z.object({
  email: z.string(),
  password: z.string(),
});

export const loginRequestSchema = z.object({
  email: z.string(),
  password: z.string(),
});

export const errorBodySchema = z.object({
  error: z.object({ en: z.string() }),
});

export type Account = z.infer<typeof accountSchema>;
export type RegisterRequest = z.infer<typeof registerRequestSchema>;
export type RegisterResponse = Account;
export type LoginRequest = z.infer<typeof loginRequestSchema>;
export type LoginResponse = Account;
export type MeResponse = Account;
export type ErrorBody = z.infer<typeof errorBodySchema>;
