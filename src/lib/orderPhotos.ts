import type { OrderPhoto, OrderPhotoTarget } from "../types";
import { supabase } from "./supabase";

const BUCKET = "order-photos";
const MAX_COPY_BYTES = 400 * 1024;
const COPY_SIDES = [1200, 900, 600];
const LINK_SECONDS = 60 * 60;

interface OrderPhotoRow {
  id: string;
  order_id: string;
  product_id: string;
  size: string | null;
  unit: number | null;
  path: string | null;
}

async function drawCopy(photo: ImageBitmap, side: number) {
  const scale = Math.min(1, side / Math.max(photo.width, photo.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(photo.width * scale));
  canvas.height = Math.max(1, Math.round(photo.height * scale));
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(photo, 0, 0, canvas.width, canvas.height);
  return new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.8)
  );
}

export async function smallCopy(file: Blob) {
  const photo = await createImageBitmap(file);
  try {
    for (const side of COPY_SIDES) {
      const copy = await drawCopy(photo, side);
      if (copy && copy.size <= MAX_COPY_BYTES) return copy;
    }
  } finally {
    photo.close();
  }
  throw new Error("The photo couldn't be made small enough");
}

// The photos are still emailed if the copies can't be made. The order is always
// named, so the admin area can say which photos are only in the email.
export async function addOrderCopies(
  form: FormData,
  photos: Blob[],
  target: OrderPhotoTarget
) {
  form.append("order_id", target.orderId);
  form.append("product_id", target.productId);
  if (target.size) form.append("size", target.size);
  if (target.unit) form.append("unit", String(target.unit));
  try {
    const copies = await Promise.all(photos.map(smallCopy));
    for (const copy of copies) form.append("copies", copy);
  } catch (err) {
    console.error("Failed to copy photos for the admin area:", err);
  }
}

async function photoLinks(paths: string[]) {
  if (paths.length === 0) return new Map<string | null, string>();
  const { data, error } = await supabase.storage
    .from(BUCKET)
    .createSignedUrls(paths, LINK_SECONDS);
  if (error) throw error;
  return new Map(data.map((link) => [link.path, link.signedUrl]));
}

export async function getOrderPhotos(): Promise<OrderPhoto[]> {
  const { data, error } = await supabase
    .from("order_photos")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw error;
  const rows = (data as OrderPhotoRow[]).filter((row) => row.order_id);
  const urls = await photoLinks(rows.flatMap((row) => row.path ?? []));

  return rows
    .map((row) => ({
      id: row.id,
      orderId: row.order_id,
      productId: row.product_id,
      size: row.size ?? undefined,
      unit: row.unit ?? undefined,
      url: (row.path && urls.get(row.path)) || undefined,
    }))
    .sort((a, b) => (a.unit ?? 0) - (b.unit ?? 0));
}
