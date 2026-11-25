import { describe, expect, it, vi } from "vitest";
import { handleMobileRequest, LIMITS, type Deps } from "./mobile-api.server";

const meal = {
  id: "m1",
  date: "2026-11-25",
  mealType: "Lunch",
  title: "Rice",
  items: [],
  oilTsp: 1,
  oilEstimated: true,
  source: "photo",
  loggedAt: 1,
};
const profile = {
  name: "A",
  sex: "male",
  age: 30,
  weightKg: 70,
  heightCm: 175,
  activity: "light",
  goal: "maintain",
};

function setup() {
  const data = {
    listMeals: vi.fn(async (..._args: unknown[]) => []),
    applyMealMutation: vi.fn(async (_c, _u, m) => ({ revision: m.revision })),
    listCoachMessages: vi.fn(async () => []),
    readProfile: vi.fn(async () => null),
    writeProfile: vi.fn(async () => ({ saved: true })),
  };
  const deps = {
    authenticate: vi.fn(async (t: string) =>
      t === "good" ? { userId: "session-user", client: {} } : null,
    ),
    data,
    ai: { estimateFood: vi.fn(), estimatePhoto: vi.fn() },
  } as unknown as Deps;
  return { deps, data };
}
const req = (method: string, body?: string, token: string | null = "good") =>
  new Request("http://x/api/mobile/v1/x", {
    method,
    ...(body === undefined ? {} : { body }),
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });

describe("mobile api v1", () => {
  it("returns 401 without a bearer token", async () => {
    const res = await handleMobileRequest(req("GET", undefined, null), "meals", setup().deps);
    expect(res.status).toBe(401);
    expect((await res.json()).error.code).toBe("unauthorized");
    expect(res.headers.get("cache-control")).toBe("no-store");
  });
  it("returns 401 for an invalid bearer token", async () => {
    expect(
      (await handleMobileRequest(req("GET", undefined, "bad"), "profile", setup().deps)).status,
    ).toBe(401);
  });
  it("returns 400 for invalid JSON and invalid profile", async () => {
    const { deps } = setup();
    expect((await handleMobileRequest(req("PUT", "{nope"), "profile", deps)).status).toBe(400);
    const res = await handleMobileRequest(
      req("PUT", JSON.stringify({ ...profile, age: 500 })),
      "profile",
      deps,
    );
    expect(res.status).toBe(400);
    expect((await res.json()).error.details[0].path).toBe("age");
  });
  it("returns 413 for oversized bodies", async () => {
    const big = JSON.stringify({ query: "x".repeat(LIMITS.json + 1) });
    expect(
      (await handleMobileRequest(req("POST", big), "estimates/food", setup().deps)).status,
    ).toBe(413);
  });
  it("keeps the existing food query limit of 300 characters", async () => {
    const res = await handleMobileRequest(
      req("POST", JSON.stringify({ query: "x".repeat(301) })),
      "estimates/food",
      setup().deps,
    );
    expect(res.status).toBe(400);
  });
  it("uses the session user id and rejects caller-supplied user ids", async () => {
    const { deps, data } = setup();
    const rejected = await handleMobileRequest(
      req("POST", JSON.stringify({ id: "m1", meal, revision: "r", user_id: "other" })),
      "meals/mutations",
      deps,
    );
    expect(rejected.status).toBe(400);
    expect((await rejected.json()).error.code).toBe("owner_not_allowed");
    expect(data.applyMealMutation).not.toHaveBeenCalled();
    const ok = await handleMobileRequest(
      req("POST", JSON.stringify({ id: "m1", meal, revision: "r" })),
      "meals/mutations",
      deps,
    );
    expect(ok.status).toBe(200);
    expect(data.applyMealMutation.mock.calls[0]?.[1]).toBe("session-user");
    await handleMobileRequest(req("GET"), "meals", deps);
    expect(data.listMeals.mock.calls[0]?.[1]).toBe("session-user");
  });
  it("returns 404 and 405 as structured errors", async () => {
    const { deps } = setup();
    expect((await handleMobileRequest(req("GET"), "nope", deps)).status).toBe(404);
    expect((await handleMobileRequest(req("DELETE"), "meals", deps)).status).toBe(405);
  });
});
