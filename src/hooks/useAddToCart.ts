import { useEffect, useState } from "react";
import { useCart } from "./useCart";
import { useTrackEvent } from "./useTrackEvent";
import { ADD_TO_CART_EVENT } from "../lib/analytics";
import { Product, ProductSize } from "../types";

export function useAddToCart(product: Product, option: ProductSize) {
  const { add } = useCart();
  const trackEvent = useTrackEvent();
  const [added, setAdded] = useState(false);

  useEffect(() => {
    if (!added) return;
    const timer = setTimeout(() => setAdded(false), 2000);
    return () => clearTimeout(timer);
  }, [added]);

  function addToCart(quantity: number) {
    add(product, option, quantity);
    trackEvent(ADD_TO_CART_EVENT, "/products", {
      productId: product.id,
      name: product.name,
      quantity,
    });
    setAdded(true);
  }

  return { added, addToCart };
}
