import { useContext } from "react";
import { ShopSearchContext } from "../contexts/ShopSearchContext";

export function useShopSearch() {
  const ctx = useContext(ShopSearchContext);
  if (!ctx)
    throw new Error("useShopSearch must be used within ShopSearchProvider");
  return ctx;
}
