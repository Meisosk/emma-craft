import { useState, useEffect, useCallback } from "react";
import {
  getProducts,
  createProduct,
  updateProduct,
  deleteProduct,
} from "../lib/products";
import { uploadProductImage, deleteProductImage } from "../lib/productImages";
import { Product, ProductInput } from "../types";
import { DB_ERROR } from "../lib/dbError";

async function withUploadedImage<T extends Partial<ProductInput>>(input: T) {
  const { imageFile, ...fields } = input;
  if (!imageFile) return { fields, uploaded: null };
  const uploaded = await uploadProductImage(imageFile);
  return { fields: { ...fields, image: uploaded }, uploaded };
}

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

  const add = async (product: ProductInput) => {
    const { fields, uploaded } = await withUploadedImage(product);
    try {
      const created = await createProduct(fields);
      setProducts((prev) => [created as Product, ...prev]);
    } catch (err) {
      await deleteProductImage(uploaded);
      throw err;
    }
  };

  const edit = async (id: string, updates: Partial<ProductInput>) => {
    const previousImage = products.find((p) => p.id === id)?.image;
    const { fields, uploaded } = await withUploadedImage(updates);
    let updated: Product;
    try {
      updated = await updateProduct(id, fields);
    } catch (err) {
      await deleteProductImage(uploaded);
      throw err;
    }
    setProducts((prev) => prev.map((p) => (p.id === id ? updated : p)));
    if (previousImage !== updated.image) await deleteProductImage(previousImage);
  };

  const remove = async (id: string) => {
    const image = products.find((p) => p.id === id)?.image;
    await deleteProduct(id);
    setProducts((prev) => prev.filter((p) => p.id !== id));
    await deleteProductImage(image);
  };

  return { products, loading, error, refresh, add, edit, remove };
}

export type ProductsState = ReturnType<typeof useProducts>;
