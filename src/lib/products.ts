import { Product, ProductInput } from "../types";
import { supabase } from "./supabase";

interface ProductRow {
  id: string;
  name: string;
  description: string;
  price: number;
  tags: string[];
  size: string | null;
  image: string | null;
  sale_count: number;
  stock: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

function mapRowToProduct(row: ProductRow): Product {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    price: row.price,
    tags: row.tags,
    size: row.size ?? undefined,
    image: row.image ?? undefined,
    saleCount: row.sale_count,
    stock: row.stock,
    isActive: row.is_active,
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

type ProductFields = Omit<ProductInput, "imageFile">;

export async function createProduct(product: ProductFields) {
  const { data, error } = await supabase
    .from("products")
    .insert({
      name: product.name,
      description: product.description,
      price: product.price,
      tags: product.tags,
      size: product.size,
      image: product.image,
      sale_count: product.saleCount,
      stock: product.stock,
      is_active: product.isActive,
    })
    .select()
    .single();
  if (error) throw error;
  return mapRowToProduct(data as ProductRow);
}

export async function updateProduct(
  id: string,
  updates: Partial<ProductFields>
) {
  const dbUpdates: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (updates.name !== undefined) dbUpdates.name = updates.name;
  if (updates.description !== undefined)
    dbUpdates.description = updates.description;
  if (updates.price !== undefined) dbUpdates.price = updates.price;
  if (updates.tags !== undefined) dbUpdates.tags = updates.tags;
  if (updates.size !== undefined) dbUpdates.size = updates.size;
  if (updates.image !== undefined) dbUpdates.image = updates.image;
  if (updates.saleCount !== undefined) dbUpdates.sale_count = updates.saleCount;
  if (updates.stock !== undefined) dbUpdates.stock = updates.stock;
  if (updates.isActive !== undefined) dbUpdates.is_active = updates.isActive;

  const { data, error } = await supabase
    .from("products")
    .update(dbUpdates)
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return mapRowToProduct(data as ProductRow);
}

export async function deleteProduct(id: string) {
  const { error } = await supabase.from("products").delete().eq("id", id);
  if (error) throw error;
}
