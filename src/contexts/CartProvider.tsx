import { useEffect, useState, type ReactNode } from "react";
import type { CartItem, Product } from "../types";
import { clampQuantity, loadCart, saveCart, toCartItem } from "../lib/cart";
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

  function add(product: Product, quantity: number) {
    setItems((prev) =>
      prev.some((item) => item.productId === product.id)
        ? prev.map((item) =>
            item.productId === product.id
              ? toCartItem(product, item.quantity + quantity)
              : item
          )
        : [...prev, toCartItem(product, quantity)]
    );
  }

  function setQuantity(productId: string, quantity: number) {
    setItems((prev) =>
      prev.map((item) =>
        item.productId === productId
          ? { ...item, quantity: clampQuantity(quantity) }
          : item
      )
    );
  }

  function remove(productId: string) {
    setItems((prev) => prev.filter((item) => item.productId !== productId));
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
      setItems((prev) =>
        prev.flatMap((item) => {
          const product = products.find((p) => p.id === item.productId);
          return product ? [toCartItem(product, item.quantity)] : [];
        })
      );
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
