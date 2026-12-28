import { CartItem, Product, ProductSize } from "../types";
import { mainPhoto } from "./utils";

const STORAGE_KEY = "emma-craft-cart";

export const MAX_QUANTITY = 99;

export const clampQuantity = (quantity: number) =>
  Math.min(MAX_QUANTITY, Math.max(1, Math.floor(quantity)));

// Each size of a product is its own line in the cart.
export const itemKey = (item: Pick<CartItem, "productId" | "size">) =>
  `${item.productId}:${item.size ?? ""}`;

export const itemLabel = (item: Pick<CartItem, "name" | "size">) =>
  item.size ? `${item.name} (${item.size})` : item.name;

export function toCartItem(
  product: Product,
  option: ProductSize,
  quantity: number
): CartItem {
  return {
    productId: product.id,
    name: product.name,
    price: option.price,
    size: option.size || undefined,
    image: mainPhoto(product),
    requiresPhotos: product.requiresPhotos,
    requiresDescription: product.requiresDescription,
    quantity: clampQuantity(quantity),
  };
}

// The item as the shop sells it now, or nothing if it's no longer sold.
export function refreshItem(item: CartItem, products: Product[]) {
  const product = products.find((p) => p.id === item.productId);
  const option =
    product?.sizes.length === 1
      ? product.sizes[0]
      : product?.sizes.find(({ size }) => size === item.size);
  return product && option ? [toCartItem(product, option, item.quantity)] : [];
}

export function loadCart(): CartItem[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCart(items: CartItem[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch (err) {
    console.error("Failed to save cart:", err);
  }
}
