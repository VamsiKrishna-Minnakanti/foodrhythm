import { describe, expect, it } from "vitest";
import { parseOffProduct } from "./foods";
describe("parseOffProduct", () => {
  it("uses the pack serving size as default portion", () => {
    const r = parseOffProduct({
      product_name: "Marie",
      brands: "Britannia,X",
      serving_quantity: "25",
      nutriments: { "energy-kcal_100g": 440, proteins_100g: 7 },
    });
    expect(r?.food.grams).toBe(25);
    expect(r?.food.name).toBe("Marie (Britannia)");
    expect(r?.food.kcalPer100).toBe(440);
  });
  it("falls back to 100 g and converts kJ", () => {
    const r = parseOffProduct({ product_name: "Oats", nutriments: { energy_100g: 1569 } });
    expect(r?.food.grams).toBe(100);
    expect(r?.food.kcalPer100).toBe(375);
  });
  it("rejects products without calories", () => {
    expect(parseOffProduct({ product_name: "X", nutriments: {} })).toBeNull();
  });
});
