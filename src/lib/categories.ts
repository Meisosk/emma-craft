import { Product } from "../types";
import { mainPhoto } from "./utils";

export type ShopCategory = { tag: string; image?: string };

export function shopCategories(
  products: Product[],
  max = 4
): ShopCategory[] {
  const visible = products.filter((p) => p.isActive);
  const counts = new Map<string, number>();
  visible.forEach((p) =>
    new Set(p.tags).forEach((tag) => counts.set(tag, (counts.get(tag) ?? 0) + 1))
  );

  const tags = [...counts.entries()]
    .sort(([a, countA], [b, countB]) => countB - countA || a.localeCompare(b))
    .slice(0, max)
    .map(([tag]) => tag);

  const usedProducts = new Set<string>();
  return tags.map((tag) => {
    const withPhoto = visible.filter((p) => p.tags.includes(tag) && mainPhoto(p));
    const pick =
      withPhoto.find((p) => !usedProducts.has(p.id)) ?? withPhoto[0];
    if (pick) usedProducts.add(pick.id);
    return { tag, image: pick && mainPhoto(pick) };
  });
}
