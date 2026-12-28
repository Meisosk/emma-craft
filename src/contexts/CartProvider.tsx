import { useEffect, useState, type ReactNode } from "react";
import type { CartItem, Product, ProductSize } from "../types";
import {
  clampQuantity,
  itemKey,
  loadCart,
  refreshItem,
  saveCart,
  toCartItem,
} from "../lib/cart";
import { EMPTY_DRAFT } from "../lib/orderRequests";
import { getProductsByIds } from "../lib/products";
import { CartContext } from "./CartContext";

export function CartProvider(props: { children: ReactNode }) {
  const { children } = props;
  const [items, setItems] = useState<CartItem[]>(loadCart);
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    saveCart(items);
  }, [items]);

  function add(product: Product, option: ProductSize, quantity: number) {
    const added = toCartItem(product, option, quantity);
    const key = itemKey(added);
    setItems((prev) =>
      prev.some((item) => itemKey(item) === key)
        ? prev.map((item) =>
            itemKey(item) === key
              ? toCartItem(product, option, item.quantity + quantity)
              : item
          )
        : [...prev, added]
    );
  }

  function setQuantity(key: string, quantity: number) {
    setItems((prev) =>
      prev.map((item) =>
        itemKey(item) === key
          ? { ...item, quantity: clampQuantity(quantity) }
          : item
      )
    );
  }

  function remove(key: string) {
    setItems((prev) => prev.filter((item) => itemKey(item) !== key));
  }

  function clear() {
    setItems([]);
  }

  async function refresh() {
    if (items.length === 0) return;
    try {
      const products = await getProductsByIds(
        items.map((item) => item.productId)
      );
      setItems((prev) => prev.flatMap((item) => refreshItem(item, products)));
    } catch (err) {
      console.error("Failed to refresh cart:", err);
    }
  }

  return (
    <CartContext.Provider
      value={{
        items,
        count: items.reduce((sum, item) => sum + item.quantity, 0),
        total: items.reduce((sum, item) => sum + item.price * item.quantity, 0),
        add,
        setQuantity,
        remove,
        clear,
        refresh,
        draft,
        setDraft,
        notice,
        setNotice,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}
