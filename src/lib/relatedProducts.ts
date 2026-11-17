import { Product } from "../types";

export function pickRelatedProducts(
  product: Product,
  products: Product[],
  count = 3
) {
  const tags = new Set(product.tags);
  return products
    .filter((other) => other.id !== product.id && other.isActive)
    .map((other, index) => ({
      other,
      index,
      shared: other.tags.filter((tag) => tags.has(tag)).length,
    }))
    .sort((a, b) => b.shared - a.shared || a.index - b.index)
    .slice(0, count)
    .map(({ other }) => other);
}
