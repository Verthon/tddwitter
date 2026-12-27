import { Hono } from "hono";
import { describe, expect, it } from "vitest";

import { requireJsonContentType } from "../requireJsonContentType.js";

const statusFor = async (contentType: string) => {
  const app = new Hono().post("/", requireJsonContentType, (c) => c.body(null, 204));
  const res = await app.request("/", { method: "POST", headers: { "Content-Type": contentType } });
  return res.status;
};

describe("requireJsonContentType", () => {
  it("allows parameters and any letter case", async () => {
    expect(await statusFor("Application/JSON; charset=utf-8")).toBe(204);
  });

  it("refuses a media type that only starts like JSON", async () => {
    expect(await statusFor("application/jsonp")).toBe(400);
  });
});
