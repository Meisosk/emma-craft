import { useState, useEffect, useCallback } from "react";
import {
  getProducts,
  createProduct,
  updateProduct,
  deleteProduct,
} from "../lib/products";
import { Product } from "../types";
import { DB_ERROR } from "../lib/dbError";

// Lives outside the hook so it survives the products page unmounting
// (e.g. visiting a product and coming back). Cleared on a full page reload.
let productsCache: Product[] | null = null;

export function useProducts() {
  const [products, setProductsState] = useState<Product[]>(
    productsCache ?? []
  );
  const [loading, setLoading] = useState(!productsCache);
  const [error, setError] = useState<string | null>(null);

  // Keep the cache in step with every change to the list.
  const setProducts = useCallback(
    (update: (prev: Product[]) => Product[]) => {
      setProductsState((prev) => {
        const next = update(prev);
        productsCache = next;
        return next;
      });
    },
    []
  );

  const fetchProducts = useCallback(async () => {
    try {
      const data = await getProducts();
      setProducts(() => data);
      setError(null);
    } catch (err) {
      console.error(err);
      setError(DB_ERROR);
    } finally {
      setLoading(false);
    }
  }, [setProducts]);

  useEffect(() => {
    if (productsCache) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchProducts();
  }, [fetchProducts]);

  const refresh = useCallback(async () => {
    setLoading(true);
    await fetchProducts();
  }, [fetchProducts]);

  const add = async (
    product: Omit<Product, "id" | "createdAt" | "updatedAt">
  ) => {
    const created = await createProduct(product);
    setProducts((prev) => [created as Product, ...prev]);
  };

  const edit = async (id: string, updates: Partial<Product>) => {
    const updated = await updateProduct(id, updates);
    setProducts((prev) =>
      prev.map((p) => (p.id === id ? (updated as Product) : p))
    );
  };

  const remove = async (id: string) => {
    await deleteProduct(id);
    setProducts((prev) => prev.filter((p) => p.id !== id));
  };

  return { products, loading, error, refresh, add, edit, remove };
}
