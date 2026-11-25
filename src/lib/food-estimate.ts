import { z } from "zod";

export const foodEstimateSchema = z.object({
  name: z.string().trim().min(1).max(100),
  grams: z.number().finite().positive().max(5000),
  kcalPer100: z.number().finite().min(0).max(1000),
  proteinPer100: z.number().finite().min(0).max(100),
  carbsPer100: z.number().finite().min(0).max(100),
  fatPer100: z.number().finite().min(0).max(100),
  notes: z.string().max(500),
});

export function parseFoodEstimate(raw: unknown) {
  const { notes, ...food } = foodEstimateSchema.parse(raw);
  return { food: { ...food, gramsEstimated: true, nutritionEstimated: true }, notes };
}
