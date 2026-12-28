import { useState, useEffect } from "react";
import { useLocation } from "react-router-dom";
import { getProduct } from "../lib/products";
import { Product } from "../types";
import { DB_ERROR } from "../lib/dbError";
import { useAuth } from "./useAuth";

// No matching row, or an id that isn't a valid product id format.
const NOT_FOUND_CODES = ["PGRST116", "22P02"];

export function useProduct(id: string | undefined) {
  // ProductCard passes the product it already loaded through router state.
  // Direct visits (typed URL, shared link) have no state and fall back to a fetch.
  const location = useLocation();
  const passed = (location.state as { product?: Product } | null)?.product;
  // A copy passed before the site was updated has no photo list or sizes.
  const usable = passed?.photos && passed.sizes && passed.id === id;
  const cached = usable ? passed : null;
  // The passed copy survives a page refresh, so the owner's own changes would
  // look undone. Owners get a fresh copy as well.
  const { effectiveUser } = useAuth();
  const refresh = !!cached && !!effectiveUser;

  const [product, setProduct] = useState<Product | null>(cached);
  const [loading, setLoading] = useState(!cached);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    if (cached) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setProduct(cached);
      setError(null);
      setLoading(false);
      if (!refresh) return;
    } else {
      setLoading(true);
    }
    let cancelled = false;
    getProduct(id)
      .then((data) => {
        if (cancelled) return;
        setProduct(data);
        setError(null);
      })
      .catch((err) => {
        if (cancelled || cached) return;
        setProduct(null);
        if (NOT_FOUND_CODES.includes(err?.code)) {
          // No error, so the page shows the not-found page.
          setError(null);
        } else {
          console.error(err);
          setError(DB_ERROR);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id, cached, refresh]);

  return { product, loading, error };
}
