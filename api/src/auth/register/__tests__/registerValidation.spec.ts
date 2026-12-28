import { describe, it, expect } from "vitest";
import { registerSchema } from "../registerValidation.js";
import { passwordValidationConfig } from "../../config/passwordValidationConfig.js";

describe("registerSchema", () => {
  it("accepts valid email and password", () => {
    const result = registerSchema.safeParse({
      username: "user",
      email: "user@example.com",
      password: "correct-horse-battery-1",
    });
    expect(result.success).toBe(true);
  });

  it("rejects invalid email", () => {
    const result = registerSchema.safeParse({
      username: "user",
      email: "not-an-email",
      password: "correct-horse-battery-1",
    });
    expect(result.success).toBe(false);
  });

  it("rejects missing email", () => {
    const result = registerSchema.safeParse({ username: "user", password: "correct-horse-battery-1" });
    expect(result.success).toBe(false);
  });

  it("rejects password one character below the minimum", () => {
    const result = registerSchema.safeParse({
      username: "user",
      email: "user@example.com",
      password: "a".repeat(passwordValidationConfig.min - 1),
    });
    expect(result.success).toBe(false);
  });

  it("accepts password of exactly the minimum length", () => {
    const result = registerSchema.safeParse({
      username: "user",
      email: "user@example.com",
      password: "a".repeat(passwordValidationConfig.min),
    });
    expect(result.success).toBe(true);
  });

  it.each([
    [passwordValidationConfig.max, true],
    [passwordValidationConfig.max + 1, false],
  ])("accepts a password of %i characters: %s", (length, isAccepted) => {
    const result = registerSchema.safeParse({
      username: "user",
      email: "user@example.com",
      password: "a".repeat(length),
    });
    expect(result.success).toBe(isAccepted);
  });

  it("rejects a username that is not a string", () => {
    const result = registerSchema.safeParse({
      username: 12345,
      email: "user@example.com",
      password: "correct-horse-battery-1",
    });
    expect(result.success).toBe(false);
  });

  it("rejects empty body", () => {
    const result = registerSchema.safeParse({});
    expect(result.success).toBe(false);
  });
});
