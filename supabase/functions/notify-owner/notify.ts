import {
  type ContactMessageRecord,
  type Email,
  type OrderPhotoSummary,
  type OrderRequestRecord,
  contactMessageEmail,
  orderRequestEmail,
} from "./emails.ts";

// After this long, an order is emailed without its photos if they're what's
// stopping it.
export const PHOTO_RETRY_MS = 30 * 60 * 1000;

export type NotifyTable = "order_requests" | "contact_messages";

export type NotifyResult = "sent" | "already_sent" | "not_found" | "unknown_table";

export interface LinkedAttachment {
  filename: string;
  path: string;
  content_id?: string;
}

export interface OrderPhotos extends OrderPhotoSummary {
  attachments: LinkedAttachment[];
}

export interface NotifyDeps {
  loadRecord: (
    table: NotifyTable,
    id: string
  ) => Promise<{ email_sent: boolean } | null>;
  loadPhotos: (order: OrderRequestRecord) => Promise<OrderPhotos>;
  sendEmail: (
    email: Email,
    idempotencyKey: string,
    attachments?: LinkedAttachment[]
  ) => Promise<void>;
  markEmailed: (table: NotifyTable, id: string) => Promise<void>;
}

const isNotifyTable = (table: unknown): table is NotifyTable =>
  table === "order_requests" || table === "contact_messages";

async function sendOrder(
  order: OrderRequestRecord,
  key: string,
  deps: NotifyDeps
) {
  try {
    const { attachments, ...photos } = await deps.loadPhotos(order);
    await deps.sendEmail(orderRequestEmail(order, photos), key, attachments);
  } catch (err) {
    const age = Date.now() - new Date(order.created_at).getTime();
    if (age < PHOTO_RETRY_MS) throw err;
    console.error("notify-owner: emailing an order without its photos:", err);
    const photos = { files: [], smaller: 0, missing: [], failed: true };
    await deps.sendEmail(orderRequestEmail(order, photos), key);
  }
}

export async function notifyOwner(
  table: unknown,
  id: string,
  deps: NotifyDeps
): Promise<NotifyResult> {
  if (!isNotifyTable(table)) return "unknown_table";

  const record = await deps.loadRecord(table, id);
  if (!record) return "not_found";
  if (record.email_sent) return "already_sent";

  const key = `${table}/${id}`;
  if (table === "order_requests")
    await sendOrder(record as OrderRequestRecord, key, deps);
  else
    await deps.sendEmail(contactMessageEmail(record as ContactMessageRecord), key);
  await deps.markEmailed(table, id);
  return "sent";
}
