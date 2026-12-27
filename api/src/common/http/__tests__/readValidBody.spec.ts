import { Hono } from "hono";
import { describe, expect, it } from "vitest";
import { z } from "zod";

import { readValidBody } from "../readValidBody.js";

const schema = z.object({
  name: z.string("Name is required").min(2, "Name is too short"),
  age: z.number("Age is required"),
});

const read = async (body: string) => {
  const app = new Hono();
  app.post("/", async (c) => c.json(await readValidBody(c, schema)));
  const res = await app.request("/", { method: "POST", body });
  return res.json();
};

describe("readValidBody", () => {
  it("returns only the fields the schema knows", async () => {
    expect(await read(JSON.stringify({ name: "Ada", age: 36, admin: true }))).toStrictEqual({
      _tag: "Success",
      value: { name: "Ada", age: 36 },
    });
  });

  it("reports the first broken rule as a plain message", async () => {
    expect(await read(JSON.stringify({ name: "A" }))).toStrictEqual({
      _tag: "Failure",
      error: { type: "VALIDATION_ERROR", message: "Name is too short" },
    });
  });

  it.each([
    ["a string", "\"Ada\""],
    ["null", "null"],
  ])("rejects %s instead of an object", async (_case, body) => {
    expect(await read(body)).toMatchObject({
      _tag: "Failure",
      error: { type: "VALIDATION_ERROR" },
    });
  });

  it("reports broken JSON as MALFORMED_JSON", async () => {
    expect(await read("{not json")).toStrictEqual({
      _tag: "Failure",
      error: { type: "MALFORMED_JSON" },
    });
  });
});
