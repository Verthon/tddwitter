import { contractIssues } from "@tddwitter/contract/exact";
import { endpoints } from "@tddwitter/contract/endpoints";
import { describe, expect, it } from "vitest";

const post = { id: "p1", avatar: "a.png", username: "ann", content: "hi", timestamp: "2026-01-01" };

describe("contractIssues", () => {
  it.each(["extra", "constructor", "toString", "__proto__"])("reports the undeclared key %s", (key) => {
    const body = JSON.parse(`{"${key}":1,${JSON.stringify(post).slice(1)}`);

    expect(contractIssues(endpoints.postDetail.response, body)).toEqual([`unknown key body.${key}`]);
  });

  it("accepts a body with only declared keys", () => {
    expect(contractIssues(endpoints.postDetail.response, post)).toEqual([]);
  });
});
