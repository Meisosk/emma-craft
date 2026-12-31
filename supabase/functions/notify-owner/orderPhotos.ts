import { MAX_COPY_BYTES, MAX_PHOTOS, photoExtension } from "./contactPhotos.ts";
import type { OrderRequestRecord } from "./emails.ts";

// At most 500 MB, so customers' photos can't fill the shop's storage.
export const MAX_SAVED_PHOTOS = 1250;
const ORDER_WINDOW_MS = 60 * 60 * 1000;
const MAX_CLEAN_UP_ROUNDS = 10;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export interface OrderPhotoRow {
  order_id: string;
  product_id: string;
  size: string | null;
  unit: number | null;
  path: string | null;
}

export interface OrderPhotoDeps {
  loadOrder: (
    id: string
  ) => Promise<Pick<OrderRequestRecord, "items" | "created_at"> | null>;
  countPhotos: () => Promise<number>;
  addRows: (rows: OrderPhotoRow[]) => Promise<void>;
  uploadFile: (path: string, bytes: Uint8Array) => Promise<void>;
}

export interface CleanUpDeps {
  expiredPhotos: () => Promise<{ id: string; path: string | null }[]>;
  removeFiles: (paths: string[]) => Promise<void>;
  removeRows: (ids: string[]) => Promise<void>;
}

export type SaveResult =
  | "saved"
  | "no_order"
  | "unknown_order"
  | "no_copies"
  | "full";

async function readCopies(form: FormData, count: number) {
  const files = form.getAll("copies");
  if (files.length !== count) return null;
  const copies: Uint8Array[] = [];
  for (const file of files) {
    if (typeof file === "string" || file.size > MAX_COPY_BYTES) return null;
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (photoExtension(bytes) !== "jpg") return null;
    copies.push(bytes);
  }
  return copies;
}

// Anyone can call this, so photos are only kept for an order just placed. Each
// one that was emailed is listed, even if its copy can't be saved.
export async function saveOrderPhotos(
  form: FormData,
  deps: OrderPhotoDeps
): Promise<SaveResult> {
  const orderId = form.get("order_id");
  if (orderId === null) return "no_order";
  if (typeof orderId !== "string" || !UUID.test(orderId))
    return "unknown_order";
  const count = form.getAll("photos").length;
  if (count === 0 || count > MAX_PHOTOS) return "no_copies";

  const order = await deps.loadOrder(orderId);
  if (!order) return "unknown_order";
  const age = Date.now() - new Date(order.created_at).getTime();
  if (age > ORDER_WINDOW_MS) return "unknown_order";
  const size = form.get("size") || null;
  const item = order.items.find(
    (one) =>
      String(one.product_id) === form.get("product_id") &&
      (one.size || null) === size
  );
  if (!item) return "unknown_order";

  const copies = await readCopies(form, count);
  const full =
    !!copies && (await deps.countPhotos()) + count > MAX_SAVED_PHOTOS;
  const files = full ? null : copies;

  const unit = Number(form.get("unit"));
  const validUnit =
    Number.isInteger(unit) && unit >= 1 && unit <= item.quantity;
  const paths = files?.map(() => `${orderId}/${crypto.randomUUID()}.jpg`);
  const rows = Array.from({ length: count }, (_, i) => ({
    order_id: orderId,
    product_id: String(item.product_id),
    size: item.size || null,
    unit: validUnit ? unit : null,
    path: paths?.[i] ?? null,
  }));
  // Listed before they're uploaded, so no file is left that clean-up can't find.
  await deps.addRows(rows);
  if (!files || !paths) return full ? "full" : "no_copies";
  await Promise.all(paths.map((path, i) => deps.uploadFile(path, files[i])));
  return "saved";
}

export async function cleanUpOrderPhotos(deps: CleanUpDeps) {
  let removed = 0;
  for (let round = 0; round < MAX_CLEAN_UP_ROUNDS; round++) {
    const photos = await deps.expiredPhotos();
    if (photos.length === 0) break;
    const paths = photos.flatMap(({ path }) => path ?? []);
    if (paths.length > 0) await deps.removeFiles(paths);
    await deps.removeRows(photos.map(({ id }) => id));
    removed += photos.length;
  }
  return removed;
}
