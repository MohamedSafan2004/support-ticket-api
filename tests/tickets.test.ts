import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";

const app = createApp();

describe("tickets access", () => {
  it.each([
    ["get", "/tickets"],
    ["post", "/tickets"],
    ["get", "/tickets/some-id"],
    ["patch", "/tickets/some-id"],
    ["post", "/tickets/some-id/replies"],
    ["get", "/admin/stats"],
    ["get", "/admin/staff"],
  ] as const)("requires a token for %s %s", async (method, path) => {
    const res = await request(app)[method](path);

    expect(res.status).toBe(401);
  });

  it("rejects a forged token on the admin routes", async () => {
    const res = await request(app).get("/admin/stats").set("Authorization", "Bearer not-a-token");

    expect(res.status).toBe(401);
  });
});
