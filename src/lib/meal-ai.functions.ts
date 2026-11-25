import { createServerFn } from "@tanstack/react-start";
import type { PlateItem } from "./nutrition";

export interface PhotoEstimate {
  title: string;
  items: PlateItem[];
  oilTsp: number;
  notes: string;
}

export const estimateMealFromPhoto = createServerFn({ method: "POST" })
  .inputValidator((d: { image: string; hint?: string }) => {
    if (typeof d?.image !== "string" || !d.image.startsWith("data:image/"))
      throw new Error("Invalid image");
    if (d.image.length > 6_000_000) throw new Error("Image too large");
    return { image: d.image, hint: typeof d.hint === "string" ? d.hint.slice(0, 300) : "" };
  })
  .handler(async ({ data }): Promise<PhotoEstimate> => {
    const { estimatePhoto } = await import("./ai-estimates.server");
    return estimatePhoto(data);
  });
