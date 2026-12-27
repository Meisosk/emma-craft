import { CartItem, Product } from "../types";
import { mainPhoto } from "./utils";

const STORAGE_KEY = "emma-craft-cart";

export const MAX_QUANTITY = 99;

export const clampQuantity = (quantity: number) =>
  Math.min(MAX_QUANTITY, Math.max(1, Math.floor(quantity)));

export function toCartItem(product: Product, quantity: number): CartItem {
  return {
    productId: product.id,
    name: product.name,
    price: product.price,
    size: product.size,
    image: mainPhoto(product),
    requiresPhotos: product.requiresPhotos,
    requiresDescription: product.requiresDescription,
    quantity: clampQuantity(quantity),
  };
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
