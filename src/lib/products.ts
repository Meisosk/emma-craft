import { PhotoList, Product, ProductInput, ProductSize } from "../types";
import { supabase } from "./supabase";
import { lowestPrice } from "./utils";

interface ProductRow {
  id: string;
  name: string;
  description: string;
  price: number;
  tags: string[];
  size: string | null;
  sizes?: ProductSize[] | null;
  image: string | null;
  images?: string[] | null;
  sale_count: number;
  stock: number;
  is_active: boolean;
  requires_photos?: boolean;
  requires_description?: boolean;
  created_at: string;
  updated_at: string;
}

// The table keeps the main photo in `image`, and the whole list in `images`
// once a product has several.
function readPhotos(row: ProductRow): PhotoList {
  const { image, images } = row;
  if (!image) return { items: [], mainProductImgIdx: 0 };
  const items = images?.includes(image) ? images : [image];
  return { items, mainProductImgIdx: items.indexOf(image) };
}

// Products with one photo save without the list, so they work with or
// without the images column.
function photoColumns(photos: PhotoList, previous?: PhotoList) {
  const { items, mainProductImgIdx } = photos;
  const usesList = items.length > 1 || (previous?.items.length ?? 0) > 1;
  return {
    image: items[mainProductImgIdx] ?? null,
    ...(usesList && { images: items }),
  };
}

const sizeColumns = (sizes: ProductSize[]) => ({
  sizes,
  price: lowestPrice(sizes),
});

function mapRowToProduct(row: ProductRow): Product {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    tags: row.tags,
    sizes: row.sizes ?? [{ size: row.size ?? "", price: row.price }],
    photos: readPhotos(row),
    saleCount: row.sale_count,
    stock: row.stock,
    isActive: row.is_active,
    requiresPhotos: row.requires_photos ?? false,
    requiresDescription: row.requires_description ?? false,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function getProducts() {
  const { data, error } = await supabase
    .from("products")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data as ProductRow[]).map(mapRowToProduct);
}

export async function getProduct(id: string) {
  const { data, error } = await supabase
    .from("products")
    .select("*")
    .eq("id", id)
    .single();
  if (error) throw error;
  return mapRowToProduct(data as ProductRow);
}

export async function getProductsByIds(ids: string[]) {
  const { data, error } = await supabase
    .from("products")
    .select("*")
    .in("id", ids);
  if (error) throw error;
  return (data as ProductRow[]).map(mapRowToProduct);
}

export type ProductFields = Omit<ProductInput, "photos"> & {
  photos?: PhotoList;
};

export async function createProduct(product: ProductFields) {
  const { data, error } = await supabase
    .from("products")
    .insert({
      name: product.name,
      description: product.description,
      ...sizeColumns(product.sizes),
      tags: product.tags,
      ...(product.photos && photoColumns(product.photos)),
      sale_count: product.saleCount,
      stock: product.stock,
      is_active: product.isActive,
      requires_photos: product.requiresPhotos,
      requires_description: product.requiresDescription,
    })
    .select()
    .single();
  if (error) throw error;
  return mapRowToProduct(data as ProductRow);
}

async function updateRow(id: string, values: Record<string, unknown>) {
  const { data, error } = await supabase
    .from("products")
    .update({ ...values, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return mapRowToProduct(data as ProductRow);
}

export async function updateProduct(
  id: string,
  updates: Partial<ProductFields>,
  previousPhotos?: PhotoList
) {
  const dbUpdates: Record<string, unknown> = {};

  if (updates.name !== undefined) dbUpdates.name = updates.name;
  if (updates.description !== undefined)
    dbUpdates.description = updates.description;
  if (updates.tags !== undefined) dbUpdates.tags = updates.tags;
  if (updates.sizes !== undefined)
    Object.assign(dbUpdates, sizeColumns(updates.sizes));
  if (updates.photos !== undefined)
    Object.assign(dbUpdates, photoColumns(updates.photos, previousPhotos));
  if (updates.saleCount !== undefined) dbUpdates.sale_count = updates.saleCount;
  if (updates.stock !== undefined) dbUpdates.stock = updates.stock;
  if (updates.isActive !== undefined) dbUpdates.is_active = updates.isActive;
  if (updates.requiresPhotos !== undefined)
    dbUpdates.requires_photos = updates.requiresPhotos;
  if (updates.requiresDescription !== undefined)
    dbUpdates.requires_description = updates.requiresDescription;

  return updateRow(id, dbUpdates);
}

// Leaves `image` alone, so changing the order can't change the main photo.
export const savePhotoOrder = (id: string, urls: string[]) =>
  updateRow(id, { images: urls });

export async function deleteProduct(id: string) {
  const { error } = await supabase.from("products").delete().eq("id", id);
  if (error) throw error;
}
