import { useState, useEffect, useCallback } from "react";
import {
  getProducts,
  createProduct,
  updateProduct,
  deleteProduct,
} from "../lib/products";
import { uploadProductImage, deleteProductImage } from "../lib/productImages";
import { getProductReviews } from "../lib/productReviews";
import { PhotoList, Product, ProductInput } from "../types";
import { DB_ERROR } from "../lib/dbError";

const deletePhotos = (urls: string[]) =>
  Promise.all(urls.map(deleteProductImage));

async function getReviewPhotos(productId: string) {
  try {
    const reviews = await getProductReviews(productId);
    return reviews.flatMap(({ image }) => image ?? []);
  } catch (err) {
    console.error("Failed to find the photos in a product's reviews:", err);
    return [];
  }
}

// Uploads any new photos, then saves. If either fails, the new files are deleted.
async function saveWithPhotos<T extends Partial<ProductInput>>(
  input: T,
  save: (fields: Omit<T, "photos"> & { photos?: PhotoList }) => Promise<Product>
) {
  const { photos, ...fields } = input;
  if (!photos) return save(fields);

  const uploaded: string[] = [];
  const uploads = photos.items.map(async (item) => {
    if (typeof item === "string") return item;
    const url = await uploadProductImage(item);
    uploaded.push(url);
    return url;
  });
  try {
    const items = await Promise.all(uploads);
    return await save({ ...fields, photos: { ...photos, items } });
  } catch (err) {
    await Promise.allSettled(uploads);
    await deletePhotos(uploaded);
    throw err;
  }
}

// Lives outside the hook so it survives the products page unmounting
// (e.g. visiting a product and coming back). Cleared on a full page reload.
let productsCache: Product[] | null = null;

export function updateCachedProduct(product: Product) {
  productsCache =
    productsCache?.map((p) => (p.id === product.id ? product : p)) ?? null;
}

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
    const created = await saveWithPhotos(product, createProduct);
    setProducts((prev) => [created, ...prev]);
  };

  const edit = async (id: string, updates: Partial<ProductInput>) => {
    const previous = products.find((p) => p.id === id)?.photos;
    const updated = await saveWithPhotos(updates, (fields) =>
      updateProduct(id, fields, previous)
    );
    setProducts((prev) => prev.map((p) => (p.id === id ? updated : p)));
    const kept = updated.photos.items;
    await deletePhotos(
      previous?.items.filter((url) => !kept.includes(url)) ?? []
    );
  };

  const remove = async (id: string) => {
    const photos = products.find((p) => p.id === id)?.photos;
    const reviewPhotos = await getReviewPhotos(id);
    await deleteProduct(id);
    setProducts((prev) => prev.filter((p) => p.id !== id));
    await deletePhotos([...(photos?.items ?? []), ...reviewPhotos]);
  };

  return { products, loading, error, refresh, add, edit, remove };
}

export type ProductsState = ReturnType<typeof useProducts>;
