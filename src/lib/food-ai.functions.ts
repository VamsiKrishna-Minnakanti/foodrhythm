import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const estimateFoodByName = createServerFn({ method: "POST" })
  .inputValidator((input: { query: string }) =>
    z.object({ query: z.string().trim().min(2).max(300) }).parse(input),
  )
  .handler(async ({ data }) => {
    const { estimateFood } = await import("./ai-estimates.server");
    return estimateFood(data);
  });
