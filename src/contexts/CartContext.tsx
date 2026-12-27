import { createContext, type Dispatch, type SetStateAction } from "react";
import type { CartItem, Product, OrderDraft } from "../types";

export type CartContextValue = {
  items: CartItem[];
  count: number;
  total: number;
  add: (product: Product, quantity: number) => void;
  setQuantity: (productId: string, quantity: number) => void;
  remove: (productId: string) => void;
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
