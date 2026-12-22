import type { MealEntry } from "./nutrition";

export interface VeriSyncExportEvaluation {
  decision: "ALLOW_VERIFIED" | "ALLOW_WITH_TAG" | "QUARANTINE";
  kcalLower: number;
  kcalExpected: number;
  kcalUpper: number;
  relativeUncertainty: number;
  unverifiedAxes: string[];
  reasons: string[];
}

export interface VeriSyncTelemetrySnapshot {
  clinicalExportsAllowed: number;
  clinicalExportsQuarantined: number;
  quarantineRatePct: number;
  aiCorrectionEvents: number;
  meanAbsoluteCorrectionDelta: number;
  offlineMutationsQueued: number;
  offlineMutationsSynced: number;
  staleAcksFenced: number;
  crossAccountResponsesDiscarded: number;
  authExpiredPreservedEvents: number;
}

interface NativeVeriSyncPlugin {
  evaluateMealExport(opts: { mealJson: string }): Promise<VeriSyncExportEvaluation>;
  recordAiCorrection(opts: {
    beforeMealJson: string;
    afterMealJson: string;
  }): Promise<VeriSyncTelemetrySnapshot>;
  getTelemetrySnapshot(): Promise<VeriSyncTelemetrySnapshot>;
}

interface CapacitorWindow extends Window {
  Capacitor?: {
    Plugins?: {
      VeriSync?: NativeVeriSyncPlugin;
    };
  };
}

function getNativePlugin(): NativeVeriSyncPlugin | null {
  if (typeof window === "undefined") return null;
  return (window as CapacitorWindow).Capacitor?.Plugins?.VeriSync ?? null;
}

/**
 * Serializes a FoodRhythm [MealEntry] into the exact JSON schema expected by
 * `io.github.vamsikrishna.verisync.health.MealRecord` on Android.
 */
export function serializeMealForVeriSync(meal: MealEntry): string {
  return JSON.stringify({
    id: meal.id,
    date: meal.date,
    mealType: meal.mealType,
    title: meal.title,
    items: meal.items.map((item) => ({
      name: item.name,
      grams: item.grams,
      gramsEstimated: item.gramsEstimated,
      nutritionEstimated: item.nutritionEstimated ?? false,
      kcalPer100: item.kcalPer100,
      proteinPer100: item.proteinPer100,
      carbsPer100: item.carbsPer100,
      fatPer100: item.fatPer100,
    })),
    oilTsp: meal.oilTsp,
    oilEstimated: meal.oilEstimated,
    source: meal.source,
    loggedAtEpochMs: meal.loggedAt,
  });
}

export const veriSyncBridge = {
  isAvailable(): boolean {
    return getNativePlugin() !== null;
  },

  async evaluateMealExport(meal: MealEntry): Promise<VeriSyncExportEvaluation | null> {
    const plugin = getNativePlugin();
    if (!plugin) return null;
    return plugin.evaluateMealExport({ mealJson: serializeMealForVeriSync(meal) });
  },

  async recordAiCorrection(
    beforeMeal: MealEntry,
    afterMeal: MealEntry,
  ): Promise<VeriSyncTelemetrySnapshot | null> {
    const plugin = getNativePlugin();
    if (!plugin) return null;
    return plugin.recordAiCorrection({
      beforeMealJson: serializeMealForVeriSync(beforeMeal),
      afterMealJson: serializeMealForVeriSync(afterMeal),
    });
  },

  async getTelemetrySnapshot(): Promise<VeriSyncTelemetrySnapshot | null> {
    const plugin = getNativePlugin();
    if (!plugin) return null;
    return plugin.getTelemetrySnapshot();
  },
};
