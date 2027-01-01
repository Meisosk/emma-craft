import type { Options } from "browser-image-compression";
import type { OrderPhoto, OrderPhotoTarget } from "../types";
import { supabase } from "./supabase";

const BUCKET = "order-photos";
const ORIGINALS_BUCKET = "order-originals";
const MAX_COPY_BYTES = 400 * 1024;
const LINK_SECONDS = 60 * 60;
// These match the limits in the notify-owner function.
export const MAX_ORDER_PHOTOS = 30;
export const MAX_EMAIL_PHOTO_BYTES = 25 * 1024 * 1024;

interface OrderPhotoRow {
  id: string;
  order_id: string;
  product_id: string;
  size: string | null;
  unit: number | null;
  path: string | null;
}

interface UploadTarget {
  path: string;
  token: string;
}

interface PhotoUpload {
  original: UploadTarget | null;
  copy: UploadTarget | null;
}

export interface OutgoingPhoto {
  file: Blob;
  name: string;
  target: OrderPhotoTarget;
}

// Saved as JPG, since making a large PNG smaller freezes the page for a while.
// The library's worker is off because it loads code from another website.
async function shrink(file: Blob, maxBytes: number, options: Options) {
  const { default: compress } = await import("browser-image-compression");
  return compress(file as File, {
    ...options,
    maxSizeMB: maxBytes / 1024 / 1024,
    fileType: "image/jpeg",
    useWebWorker: false,
  });
}

export const smallCopy = (file: Blob) =>
  shrink(file, MAX_COPY_BYTES, { maxWidthOrHeight: 1200, initialQuality: 0.8 });

// Photos are sent as they are, unless they're too much for one email together.
export async function fitInEmail(files: Blob[], limit = MAX_EMAIL_PHOTO_BYTES) {
  const total = files.reduce((sum, file) => sum + file.size, 0);
  if (total <= limit) return files;
  const share = limit / files.length;
  const fitted: Blob[] = [];
  for (const file of files) {
    fitted.push(
      file.size > share
        ? await shrink(file, share, { initialQuality: 0.92 })
        : file
    );
  }
  return fitted;
}

async function upload(bucket: string, to: UploadTarget | null, file?: Blob) {
  if (!to || !file) return false;
  for (let attempt = 1; attempt <= 2; attempt++) {
    const { error } = await supabase.storage
      .from(bucket)
      .uploadToSignedUrl(to.path, to.token, file);
    if (!error || /already exists/i.test(error.message)) return true;
    console.error(`Failed to upload a photo (attempt ${attempt}):`, error);
  }
  return false;
}

// Uploads the full photos for the order's email and small copies for the admin
// area. Returns the photos that didn't make it.
export async function uploadOrderPhotos(
  orderId: string,
  photos: OutgoingPhoto[]
): Promise<OutgoingPhoto[]> {
  const sending = photos.slice(0, MAX_ORDER_PHOTOS);
  try {
    const originals = await fitInEmail(sending.map(({ file }) => file));
    // One at a time, since a full-size photo takes a lot of memory to draw.
    const copies: (Blob | undefined)[] = [];
    for (const { file } of sending) {
      copies.push(
        await smallCopy(file).catch((err) => {
          console.error("Failed to copy a photo for the admin area:", err);
          return undefined;
        })
      );
    }
    const { data, error } = await supabase.functions.invoke<{
      uploads: PhotoUpload[];
    }>("notify-owner", {
      body: {
        order_id: orderId,
        photos: sending.map(({ target }, i) => ({
          product_id: target.productId,
          size: target.size ?? null,
          unit: target.unit ?? null,
          type: originals[i].type,
        })),
      },
    });
    if (error) throw error;
    const uploaded = await Promise.all(
      data!.uploads.map(async ({ original, copy }, i) => {
        const done = await Promise.all([
          upload(ORIGINALS_BUCKET, original, originals[i]),
          upload(BUCKET, copy, copies[i]),
        ]);
        return done.includes(true);
      })
    );
    return photos.filter((_, i) => !uploaded[i]);
  } catch (err) {
    console.error("Failed to upload the order's photos:", err);
    return photos;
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
