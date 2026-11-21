import { createServerFn } from "@tanstack/react-start";
import type { PlateItem } from "./nutrition";

export interface PhotoEstimate { title: string; items: PlateItem[]; oilTsp: number; notes: string }

const PROMPT = `You estimate nutrition for photographed meals, with strong knowledge of home-cooked South Asian food (rice, sambar, rasam, poriyal, kootu, dal, roti, dosa, idli, curries).
Identify each separate food on the plate. For each give realistic cooked-weight grams visible and nutrition per 100 g of that cooked dish EXCLUDING added cooking oil/ghee (oil is estimated separately).
Estimate total added cooking oil/ghee for the plate in teaspoons (home cooking typically 1-3 tsp per plate).
Return JSON only: {"title": short meal name, "items":[{"name":string,"grams":number,"kcalPer100":number,"proteinPer100":number,"carbsPer100":number,"fatPer100":number}], "oilTsp": number, "notes": one sentence on what was hardest to judge}.
If no food is visible return {"title":"","items":[],"oilTsp":0,"notes":"No food found"}.`;

export const estimateMealFromPhoto = createServerFn({ method: "POST" })
  .inputValidator((d: { image: string; hint?: string }) => {
    if (typeof d?.image !== "string" || !d.image.startsWith("data:image/")) throw new Error("Invalid image");
    if (d.image.length > 6_000_000) throw new Error("Image too large");
    return { image: d.image, hint: typeof d.hint === "string" ? d.hint.slice(0, 300) : "" };
  })
  .handler(async ({ data }): Promise<PhotoEstimate> => {
    const { generateChatCompletion } = await import("@lovable.dev/ai-gateway");
    try {
      const res = await generateChatCompletion({
        model: "openai/gpt-6.1-terra",
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: PROMPT },
          { role: "user", content: [
            { type: "text", text: data.hint ? `User note: ${data.hint}` : "Estimate this meal." },
            { type: "image_url", image_url: { url: data.image } },
          ] },
        ],
      });
      const text = res.choices?.[0]?.message?.content;
      const raw = JSON.parse(typeof text === "string" ? text : "{}");
      const num = (v: unknown) => (typeof v === "number" && isFinite(v) && v >= 0 ? Math.round(v * 10) / 10 : 0);
      const items: PlateItem[] = (Array.isArray(raw.items) ? raw.items : []).slice(0, 12).map((i: Record<string, unknown>) => ({
        name: String(i["name"] ?? "Food").slice(0, 60),
        grams: Math.round(num(i["grams"])),
        gramsEstimated: true,
        kcalPer100: num(i["kcalPer100"]), proteinPer100: num(i["proteinPer100"]), carbsPer100: num(i["carbsPer100"]), fatPer100: num(i["fatPer100"]),
      }));
      return { title: String(raw.title ?? "").slice(0, 80) || "Meal", items, oilTsp: Math.min(num(raw.oilTsp), 10), notes: String(raw.notes ?? "").slice(0, 200) };
    } catch (e) {
      console.error("estimateMealFromPhoto failed", e);
      const name = (e as { name?: string })?.name ?? "";
      if (name.includes("Payment")) throw new Error("AI credits are used up. Add credits to keep using photo logging.");
      if (name.includes("RateLimit")) throw new Error("Too many requests right now. Please try again in a minute.");
      throw new Error("Couldn't read this photo. Try again or add foods by search.");
    }
  });
