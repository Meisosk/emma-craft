import type { Product, ProductSize } from "../types";

export function mainPhoto(product: Pick<Product, "photos">) {
  const { items, mainProductImgIdx } = product.photos;
  return items.at(mainProductImgIdx);
}

export const lowestPrice = (sizes: ProductSize[]) =>
  Math.min(...sizes.map(({ price }) => price));
