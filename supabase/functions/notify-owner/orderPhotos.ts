import { photoExtension } from "./contactPhotos.ts";
import {
  type OrderPhotoFile,
  type OrderRequestRecord,
  itemLabel,
} from "./emails.ts";
import type { LinkedAttachment, OrderPhotos } from "./notify.ts";

export type Bucket = "order-originals" | "order-photos";

export const MAX_ORDER_PHOTOS = 30;
// At most 500 MB of copies and 400 MB of originals, so customers' photos can't
// fill the shop's storage.
export const MAX_SAVED_PHOTOS = 1250;
export const MAX_ORIGINALS = 40;
// Resend takes 40 MB, counted after encoding makes the photos a third bigger.
export const MAX_EMAIL_PHOTO_BYTES = 25 * 1024 * 1024;
const ORDER_WINDOW_MS = 60 * 60 * 1000;
const MAX_CLEAN_UP_ROUNDS = 10;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export interface OrderPhotoRow {
  order_id: string;
  product_id: string;
  size: string | null;
  unit: number | null;
  path: string | null;
  original_path: string | null;
}

export interface UploadTarget {
  path: string;
  token: string;
}

export interface PhotoUpload {
  original: UploadTarget | null;
  copy: UploadTarget | null;
}

export interface StartDeps {
  loadOrder: (id: string) => Promise<OrderRequestRecord | null>;
  loadRows: (orderId: string) => Promise<OrderPhotoRow[]>;
  countCopies: () => Promise<number>;
  countOriginals: () => Promise<number>;
  addRows: (rows: OrderPhotoRow[]) => Promise<void>;
  signUpload: (bucket: Bucket, path: string) => Promise<UploadTarget>;
}

export interface AttachDeps {
  loadRows: (orderId: string) => Promise<OrderPhotoRow[]>;
  listFiles: (bucket: Bucket, orderId: string) => Promise<Map<string, number>>;
  readStart: (bucket: Bucket, path: string) => Promise<Uint8Array>;
  signDownload: (bucket: Bucket, path: string) => Promise<string>;
}

export interface CleanUpDeps {
  expiredOriginals: () => Promise<{ id: string; path: string }[]>;
  expiredPhotos: () => Promise<{ id: string; path: string | null }[]>;
  removeFiles: (bucket: Bucket, paths: string[]) => Promise<void>;
  forgetOriginals: (ids: string[]) => Promise<void>;
  removeRows: (ids: string[]) => Promise<void>;
}

export interface StartResult {
  status: number;
  body: { uploads: PhotoUpload[] } | { error: string };
}

const refuse = (status: number, error: string): StartResult => ({
  status,
  body: { error },
});

export const isOrderId = (id: unknown): id is string =>
  typeof id === "string" && UUID.test(id);

function readPhoto(photo: unknown, order: OrderRequestRecord) {
  if (typeof photo !== "object" || photo === null) return null;
  const { product_id, size, unit, type } = photo as Record<string, unknown>;
  const extension = EXTENSIONS[String(type)];
  const item = order.items.find(
    (one) =>
      String(one.product_id) === product_id &&
      (one.size || null) === (size || null)
  );
  if (!extension || !item) return null;
  const validUnit =
    typeof unit === "number" &&
    Number.isInteger(unit) &&
    unit >= 1 &&
    unit <= item.quantity;
  return {
    extension,
    product_id: String(item.product_id),
    size: item.size || null,
    unit: validUnit ? unit : null,
  };
}

// Anyone can call this, so it only gives upload links for an order just placed,
// and only once. The photos are listed first, so clean-up can find every file.
export async function startOrderPhotos(
  orderId: string,
  photos: unknown[],
  deps: StartDeps
): Promise<StartResult> {
  if (photos.length === 0) return refuse(400, "no_photos");
  if (photos.length > MAX_ORDER_PHOTOS) return refuse(400, "too_many_photos");

  const order = await deps.loadOrder(orderId);
  if (!order || order.email_sent) return refuse(404, "unknown_order");
  const age = Date.now() - new Date(order.created_at).getTime();
  if (age > ORDER_WINDOW_MS) return refuse(404, "unknown_order");
  const found = photos.flatMap((photo) => readPhoto(photo, order) ?? []);
  if (found.length < photos.length) return refuse(400, "invalid_photo");
  if ((await deps.loadRows(orderId)).length > 0)
    return refuse(409, "already_started");

  const [copies, originals] = await Promise.all([
    deps.countCopies(),
    deps.countOriginals(),
  ]);
  const keepCopies = copies + found.length <= MAX_SAVED_PHOTOS;
  const keepOriginals = originals + found.length <= MAX_ORIGINALS;
  const rows = found.map(({ extension, ...photo }) => {
    const file = `${orderId}/${crypto.randomUUID()}`;
    return {
      order_id: orderId,
      ...photo,
      path: keepCopies ? `${file}.jpg` : null,
      original_path: keepOriginals ? `${file}.${extension}` : null,
    };
  });
  await deps.addRows(rows);

  const uploads = await Promise.all(
    rows.map(async ({ path, original_path }) => {
      const [original, copy] = await Promise.all([
        original_path && deps.signUpload("order-originals", original_path),
        path && deps.signUpload("order-photos", path),
      ]);
      return { original: original || null, copy: copy || null };
    })
  );
  return { status: 200, body: { uploads } };
}

const fileName = (label: string) =>
  label
    .replace(/[\\/:*?"<>|\p{Cc}]/gu, "")
    .replace(/\s+/g, " ")
    .trim();

function photoLabel(row: OrderPhotoRow, order: OrderRequestRecord) {
  const item = order.items.find(
    (one) =>
      String(one.product_id) === row.product_id &&
      (one.size || null) === row.size
  );
  const name = item ? itemLabel(item) : "Item";
  return row.unit ? `${name} #${row.unit}` : name;
}

// The original of each photo, or its copy when the original isn't there or
// doesn't fit in the email.
export async function loadOrderPhotos(
  order: OrderRequestRecord,
  deps: AttachDeps
): Promise<OrderPhotos> {
  const rows = await deps.loadRows(order.id);
  const photos: OrderPhotos = {
    attachments: [],
    files: [],
    smaller: 0,
    missing: [],
  };
  if (rows.length === 0) return photos;

  const [originals, copies] = await Promise.all([
    deps.listFiles("order-originals", order.id),
    deps.listFiles("order-photos", order.id),
  ]);
  let room = MAX_EMAIL_PHOTO_BYTES;
  const counts = new Map<string, number>();

  async function attach(
    bucket: Bucket,
    path: string | null,
    label: string
  ): Promise<LinkedAttachment | null> {
    const files = bucket === "order-originals" ? originals : copies;
    const size = path && files.get(path);
    if (!path || !size || size > room) return null;
    const extension = photoExtension(await deps.readStart(bucket, path));
    if (!extension) return null;
    const count = (counts.get(label) ?? 0) + 1;
    counts.set(label, count);
    room -= size;
    return {
      filename: `${fileName(label)} - photo ${count}.${extension}`,
      path: await deps.signDownload(bucket, path),
    };
  }

  const labeled = rows
    .map((row) => ({ row, label: photoLabel(row, order) }))
    .sort((a, b) => a.label.localeCompare(b.label, "en", { numeric: true }));
  const previews: { path: string; filename: string; file: OrderPhotoFile }[] = [];
  for (const { row, label } of labeled) {
    const original = await attach("order-originals", row.original_path, label);
    const attachment =
      original ?? (await attach("order-photos", row.path, label));
    if (!attachment) {
      photos.missing.push(label);
      continue;
    }
    const { filename } = attachment;
    const file: OrderPhotoFile = { item: label, filename };
    photos.attachments.push(attachment);
    photos.files.push(file);
    if (!original) photos.smaller++;
    if (row.path) previews.push({ path: row.path, filename, file });
  }

  // Small copies shown under each item, in whatever room the photos leave.
  const shown = previews.filter(({ path }) => {
    const size = copies.get(path);
    if (!size || size > room) return false;
    room -= size;
    return true;
  });
  const links = await Promise.all(
    shown.map(async ({ path, filename, file }, i) => {
      try {
        if (photoExtension(await deps.readStart("order-photos", path)) !== "jpg")
          return [];
        const link = await deps.signDownload("order-photos", path);
        file.preview = `preview-${i + 1}`;
        return [
          {
            filename: filename.replace(/\.\w+$/, " (small preview).jpg"),
            path: link,
            content_id: file.preview,
          },
        ];
      } catch (err) {
        console.error("notify-owner: a photo has no preview:", err);
        return [];
      }
    })
  );
  photos.attachments.push(...links.flat());
  return photos;
}

async function inRounds<T>(
  load: () => Promise<T[]>,
  remove: (photos: T[]) => Promise<void>
) {
  let removed = 0;
  for (let round = 0; round < MAX_CLEAN_UP_ROUNDS; round++) {
    const photos = await load();
    if (photos.length === 0) break;
    await remove(photos);
    removed += photos.length;
  }
  return removed;
}

export async function cleanUpOrderPhotos(deps: CleanUpDeps) {
  const originals = await inRounds(deps.expiredOriginals, async (photos) => {
    await deps.removeFiles(
      "order-originals",
      photos.map(({ path }) => path)
    );
    await deps.forgetOriginals(photos.map(({ id }) => id));
  });
  const copies = await inRounds(deps.expiredPhotos, async (photos) => {
    const paths = photos.flatMap(({ path }) => path ?? []);
    if (paths.length > 0) await deps.removeFiles("order-photos", paths);
    await deps.removeRows(photos.map(({ id }) => id));
  });
  return { originals, copies };
}
