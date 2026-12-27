import { supabase } from "./supabase";

const BUCKET = "emma-craft-images";

const storage = () => supabase.storage.from(BUCKET);

const publicUrlPrefix = () => storage().getPublicUrl("").data.publicUrl;

export function storagePathFromUrl(url: string | null | undefined) {
  const prefix = publicUrlPrefix();
  if (!url?.startsWith(prefix)) return null;
  return url.slice(prefix.length) || null;
}

export async function uploadProductImage(file: Blob) {
  const path = `products/${crypto.randomUUID()}.jpg`;
  const { error } = await storage().upload(path, file, {
    contentType: file.type,
    cacheControl: "31536000",
  });
  if (error) throw error;
  return storage().getPublicUrl(path).data.publicUrl;
}

export async function deleteProductImage(url: string | null | undefined) {
  const path = storagePathFromUrl(url);
  if (!path) return;
  const { error } = await storage().remove([path]);
  if (error) console.error(error);
}
