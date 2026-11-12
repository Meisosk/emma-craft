import { createContext } from "react";
import type { CartItem, Product } from "../types";

export type CartContextValue = {
  items: CartItem[];
  count: number;
  total: number;
  add: (product: Product, quantity: number) => void;
  setQuantity: (productId: string, quantity: number) => void;
  remove: (productId: string) => void;
  clear: () => void;
  refresh: () => Promise<void>;
};

export const CartContext = createContext<CartContextValue | undefined>(
  undefined
);
