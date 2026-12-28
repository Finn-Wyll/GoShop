import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { proxy } from "@/proxy";

const visit = (path: string, headers: Record<string, string> = {}) => proxy(new NextRequest(`https://shop.example${path}`, { headers }));
const passes = (r: Response) => r.headers.get("x-middleware-next") === "1";

describe("the family code", () => {
  beforeEach(() => { vi.stubEnv("GOSHOP_CODE", "abc123"); vi.stubEnv("CRON_SECRET", "nightly"); });
  afterEach(() => vi.unstubAllEnvs());

  it("lets in only devices that gave the code", () => {
    expect(visit("/").status).toBe(401);
    expect(visit("/api/prices?item=milk").status).toBe(401);
    expect(visit("/", { cookie: "goshop-code=nope" }).status).toBe(401);
    expect(passes(visit("/", { cookie: "goshop-code=abc123" }))).toBe(true);
  });
  it("remembers the device and drops the code from the address", () => {
    const r = visit("/?code=%20ABC123");
    expect(r.headers.get("location")).toBe("https://shop.example/");
    expect(r.headers.get("set-cookie")).toMatch(/goshop-code=abc123;.*Secure; HttpOnly/i);
    expect(visit("/?code=wrong").headers.get("x-middleware-rewrite")).toBe("https://shop.example/code/wrong");
  });
  it("lets the daily job reach the leaflets and nothing else", () => {
    const job = { authorization: "Bearer nightly" };
    expect(passes(visit("/api/leaflets?region=KZN&type=SPAR", job))).toBe(true);
    expect(visit("/api/prices?item=milk", job).status).toBe(401);
  });
  it("leaves sent leaflets for the route to check, but not reads", () => {
    expect(passes(proxy(new NextRequest("https://shop.example/api/leaflets", { method: "POST" })))).toBe(true);
    expect(visit("/api/leaflets?region=KZN&type=SPAR").status).toBe(401);
  });
  it("is open at home, but shut on Vercel when no code is set", () => {
    vi.stubEnv("GOSHOP_CODE", "");
    vi.stubEnv("VERCEL", "");
    expect(passes(visit("/"))).toBe(true);
    vi.stubEnv("VERCEL", "1");
    expect(visit("/?code=").status).toBe(401);
  });
});
