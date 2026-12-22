import { afterEach, describe, expect, it, vi } from "vitest";
import type { MealEntry } from "./nutrition";
import { serializeMealForVeriSync, veriSyncBridge } from "./verisync-bridge";

const sampleMeal: MealEntry = {
  id: "meal-1",
  date: "2026-12-21",
  mealType: "Lunch",
  title: "Chicken Biryani",
  items: [
    {
      name: "Chicken Biryani",
      grams: 300,
      gramsEstimated: true,
      nutritionEstimated: true,
      kcalPer100: 180,
      proteinPer100: 9,
      carbsPer100: 22,
      fatPer100: 6,
    },
  ],
  oilTsp: 2,
  oilEstimated: true,
  source: "photo",
  loggedAt: 1700000000000,
};

afterEach(() => {
  delete (window as unknown as { Capacitor?: unknown }).Capacitor;
});

describe("veriSyncBridge", () => {
  it("serializes MealEntry into VeriSync MealRecord JSON with orthogonal estimation flags", () => {
    const parsed = JSON.parse(serializeMealForVeriSync(sampleMeal));
    expect(parsed.id).toBe("meal-1");
    expect(parsed.loggedAtEpochMs).toBe(1700000000000);
    expect(parsed.items[0].gramsEstimated).toBe(true);
    expect(parsed.items[0].nutritionEstimated).toBe(true);
    expect(parsed.oilEstimated).toBe(true);
  });

  it("gracefully returns null on standard web browsers without Capacitor", async () => {
    expect(veriSyncBridge.isAvailable()).toBe(false);
    expect(await veriSyncBridge.evaluateMealExport(sampleMeal)).toBeNull();
    expect(await veriSyncBridge.getTelemetrySnapshot()).toBeNull();
  });

  it("forwards meal evaluation and AI correction deltas to native VeriSync plugin when present", async () => {
    const evaluateMealExport = vi.fn().mockResolvedValue({
      decision: "QUARANTINE",
      kcalLower: 440,
      kcalExpected: 620,
      kcalUpper: 820,
      relativeUncertainty: 0.31,
      unverifiedAxes: ["QUANTITY", "REFERENCE_DENSITY", "LATENT_MODIFIER"],
      reasons: ["BLOCKED_UNVERIFIED_AI_AXIS", "UNCERTAINTY_THRESHOLD_EXCEEDED"],
    });
    const recordAiCorrection = vi.fn().mockResolvedValue({
      clinicalExportsAllowed: 0,
      clinicalExportsQuarantined: 1,
      quarantineRatePct: 100,
      aiCorrectionEvents: 1,
      meanAbsoluteCorrectionDelta: 184,
      offlineMutationsQueued: 0,
      offlineMutationsSynced: 0,
      staleAcksFenced: 0,
      crossAccountResponsesDiscarded: 0,
      authExpiredPreservedEvents: 0,
    });
    const getTelemetrySnapshot = vi.fn();

    (window as unknown as { Capacitor?: unknown }).Capacitor = {
      Plugins: { VeriSync: { evaluateMealExport, recordAiCorrection, getTelemetrySnapshot } },
    };

    expect(veriSyncBridge.isAvailable()).toBe(true);
    const evalResult = await veriSyncBridge.evaluateMealExport(sampleMeal);
    expect(evalResult?.decision).toBe("QUARANTINE");
    expect(evaluateMealExport).toHaveBeenCalledTimes(1);

    const confirmed = {
      ...sampleMeal,
      items: [{ ...sampleMeal.items[0], grams: 220, gramsEstimated: false }],
      oilTsp: 1,
      oilEstimated: false,
    };
    const telemetry = await veriSyncBridge.recordAiCorrection(sampleMeal, confirmed);
    expect(telemetry?.meanAbsoluteCorrectionDelta).toBe(184);
    expect(recordAiCorrection).toHaveBeenCalledTimes(1);
  });
});
