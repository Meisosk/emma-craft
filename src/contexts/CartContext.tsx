import { createContext, type Dispatch, type SetStateAction } from "react";
import type { CartItem, Product, ProductSize, OrderDraft } from "../types";

export type CartContextValue = {
  items: CartItem[];
  count: number;
  total: number;
  add: (product: Product, option: ProductSize, quantity: number) => void;
  setQuantity: (key: string, quantity: number) => void;
  remove: (key: string) => void;
  clear: () => void;
  refresh: () => Promise<void>;
  draft: OrderDraft;
  setDraft: Dispatch<SetStateAction<OrderDraft>>;
  notice: string | null;
  setNotice: (notice: string | null) => void;
};

export const CartContext = createContext<CartContextValue | undefined>(
  undefined
);
