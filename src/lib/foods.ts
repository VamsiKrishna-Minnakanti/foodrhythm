import type { PlateItem } from "./nutrition";
type F = Omit<PlateItem, "gramsEstimated">;
const f = (name: string, grams: number, kcal: number, p: number, c: number, fat: number): F => ({ name, grams, kcalPer100: kcal, proteinPer100: p, carbsPer100: c, fatPer100: fat });
/** Common home dishes, per 100 g cooked, excluding added oil. Default grams = one typical serving. */
export const HOME_FOODS: F[] = [
  f("Steamed rice", 180, 130, 2.7, 28, 0.3), f("Sambar", 150, 60, 3, 8, 1.2), f("Rasam", 150, 25, 1, 4, 0.5),
  f("Beans poriyal", 80, 55, 2, 8, 1.5), f("Cabbage poriyal", 80, 45, 1.5, 7, 1.5), f("Dal (toor)", 150, 105, 6.5, 17, 0.8),
  f("Chapati", 40, 270, 9, 50, 3.5), f("Idli", 80, 130, 4, 27, 0.4), f("Plain dosa", 90, 165, 4, 29, 3.7),
  f("Coconut chutney", 40, 220, 3, 9, 19), f("Curd / yogurt", 100, 60, 3.5, 4.7, 3.3), f("Upma", 180, 115, 3, 20, 2.5),
  f("Chicken curry", 150, 140, 15, 4, 7), f("Rajma", 150, 120, 7, 18, 1.5), f("Ven pongal", 180, 125, 4, 20, 3),
];
export interface OffProduct { code: string; product_name?: string; brands?: string; nutriments?: Record<string, number> }
export async function searchOpenFoodFacts(q: string): Promise<F[]> {
  const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&json=1&page_size=20&fields=code,product_name,brands,nutriments`;
  const r = await fetch(url);
  if (!r.ok) throw new Error("Search failed");
  const j = (await r.json()) as { products?: OffProduct[] };
  return (j.products ?? []).filter((p) => p.product_name && p.nutriments?.["energy-kcal_100g"] != null).map((p) => {
    const n = p.nutriments ?? {};
    return f(`${p.product_name}${p.brands ? ` (${p.brands.split(",")[0]})` : ""}`, 100, Math.round(n["energy-kcal_100g"] ?? 0), n["proteins_100g"] ?? 0, n["carbohydrates_100g"] ?? 0, n["fat_100g"] ?? 0);
  });
}
