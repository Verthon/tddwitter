import { describe, expect, it } from "vitest";

import { loginSchema } from "../loginSchema.js";

const emailOfLength = (length: number) => `${"a".repeat(length - "@example.com".length)}@example.com`;

const accepts = (input: unknown) => loginSchema.safeParse(input).success;

describe("loginSchema", () => {
  it("accepts a one-character password", () => {
    expect(accepts({ email: "user@example.com", password: "x" })).toBe(true);
  });

  it("accepts an email of 254 characters and rejects 255", () => {
    expect(accepts({ email: emailOfLength(254), password: "right" })).toBe(true);
    expect(accepts({ email: emailOfLength(255), password: "right" })).toBe(false);
  });

  it.each([
    ["a non-object body", "user@example.com"],
    ["null", null],
    ["a non-string email", { email: 42, password: "right" }],
  ])("rejects %s", (_case, input) => {
    expect(accepts(input)).toBe(false);
  });
});
