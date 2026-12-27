import { describe, expect, it } from "vitest";

import { isSessionLive, isUseDueForRecording } from "../sessionLimits.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const NOW = Date.parse("2026-06-01T00:00:00.000Z");

const session = ({ createdAgo, usedAgo }: { createdAgo: number; usedAgo: number }) => ({
  idHash: "hash",
  accountId: 1,
  createdAt: new Date(NOW - createdAgo),
  lastUsedAt: new Date(NOW - usedAgo),
});

describe("isSessionLive", () => {
  it("ends a session exactly 30 days after its last recorded use", () => {
    expect(isSessionLive(session({ createdAgo: 40 * DAY_MS, usedAgo: 30 * DAY_MS - 1 }), NOW)).toBe(true);
    expect(isSessionLive(session({ createdAgo: 40 * DAY_MS, usedAgo: 30 * DAY_MS }), NOW)).toBe(false);
  });

  it("ends a session exactly 90 days after login", () => {
    expect(isSessionLive(session({ createdAgo: 90 * DAY_MS - 1, usedAgo: 0 }), NOW)).toBe(true);
    expect(isSessionLive(session({ createdAgo: 90 * DAY_MS, usedAgo: 0 }), NOW)).toBe(false);
  });
});

describe("isUseDueForRecording", () => {
  it("is due once the last recorded use is 24 hours old", () => {
    expect(isUseDueForRecording(session({ createdAgo: DAY_MS, usedAgo: DAY_MS - 1 }), NOW)).toBe(false);
    expect(isUseDueForRecording(session({ createdAgo: DAY_MS, usedAgo: DAY_MS }), NOW)).toBe(true);
  });
});
