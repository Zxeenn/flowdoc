import { describe, expect, it } from "vitest";
import { localRateLimit } from "./ratelimit";
import { extractJson } from "./json";

describe("rateLimit", () => {
  it("blocks after the limit and recovers after the window", () => {
    const t = 1_000_000;
    expect(localRateLimit("k1", 2, 1000, t).ok).toBe(true);
    expect(localRateLimit("k1", 2, 1000, t + 1).ok).toBe(true);
    const blocked = localRateLimit("k1", 2, 1000, t + 2);
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfter).toBeGreaterThan(0);
    expect(localRateLimit("k1", 2, 1000, t + 1500).ok).toBe(true);
  });
  it("isolates keys", () => { expect(localRateLimit("a", 1, 1000, 5).ok).toBe(true); expect(localRateLimit("b", 1, 1000, 5).ok).toBe(true); });
});

describe("extractJson", () => {
  it("handles fences and prose", () => { expect(extractJson('Sure!\n```json\n{"a":1}\n```')).toEqual({ a: 1 }); });
  it("returns null for junk or arrays", () => { expect(extractJson("nope")).toBeNull(); expect(extractJson("[1,2]")).toBeNull(); expect(extractJson("{bad")).toBeNull(); });
});
