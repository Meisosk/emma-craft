import type { Product } from "../types";

export function mainPhoto(product: Pick<Product, "photos">) {
  const { items, mainProductImgIdx } = product.photos;
  return items.at(mainProductImgIdx);
}
