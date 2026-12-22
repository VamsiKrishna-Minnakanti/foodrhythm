import { beforeEach, describe, expect, it, vi } from "vitest";
import { isAccountDeletionConfirmed } from "./account-deletion";

beforeEach(() => {
  localStorage.clear();
  vi.resetModules();
});

describe("account deletion", () => {
  it("requires the exact DELETE confirmation", () => {
    expect(isAccountDeletionConfirmed("DELETE")).toBe(true);
    expect(isAccountDeletionConfirmed("delete")).toBe(false);
    expect(isAccountDeletionConfirmed(" DELETE ")).toBe(false);
    expect(isAccountDeletionConfirmed("")).toBe(false);
  });

  it("clears only the deleted account's local cache and queued changes", async () => {
    const { mealSync, actions } = await import("./store");
    const { mealSchema } = await import("./meal-sync");
    const meal = mealSchema.parse({
      id: "private-meal",
      date: "2026-11-29",
      mealType: "Lunch",
      title: "Rice and sambar",
      items: [],
      oilTsp: 0,
      oilEstimated: false,
      source: "search",
      loggedAt: 1,
    });
    mealSync.switchAccount("account-to-delete");
    actions.addMeal(meal);
    mealSync.switchAccount("other-account");
    actions.addMeal({ ...meal, id: "other-meal" });
    localStorage.setItem("fittrack:v1", JSON.stringify({ meals: [meal] }));

    mealSync.switchAccount("account-to-delete");
    mealSync.clearAccount("account-to-delete");

    expect(localStorage.getItem("fittrack:v1:account:account-to-delete")).toBeNull();
    expect(mealSync.snapshot().meals).toEqual([]);
    expect(mealSync.snapshot().pending).toEqual({});
    mealSync.switchAccount("other-account");
    expect(mealSync.snapshot().meals.map((item) => item.id)).toEqual(["other-meal"]);
    expect(JSON.parse(localStorage.getItem("fittrack:v1") ?? "{}").meals).toHaveLength(1);
  });
});
