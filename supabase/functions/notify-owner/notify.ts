import {
  type Email,
  contactMessageEmail,
  orderReceivedEmail,
  orderRequestEmail,
} from "./emails.ts";

export type NotifyTable = "order_requests" | "contact_messages";

export type NotifyResult =
  | "sent"
  | "sent_without_reply"
  | "already_sent"
  | "not_found"
  | "unknown_table";

export interface NotifyDeps {
  loadRecord: (
    table: NotifyTable,
    id: string
  ) => Promise<{ email_sent: boolean } | null>;
  sendEmail: (email: Email, idempotencyKey: string) => Promise<void>;
  markEmailed: (table: NotifyTable, id: string) => Promise<void>;
}

const layouts: Record<NotifyTable, (record: never) => Email> = {
  order_requests: orderRequestEmail,
  contact_messages: contactMessageEmail,
};

const replies: Partial<Record<NotifyTable, (record: never) => Email>> = {
  order_requests: orderReceivedEmail,
};

const isNotifyTable = (table: unknown): table is NotifyTable =>
  typeof table === "string" && table in layouts;

async function replyToSender(
  table: NotifyTable,
  id: string,
  record: { email_sent: boolean },
  deps: NotifyDeps
) {
  const reply = replies[table];
  if (!reply) return true;

  try {
    await deps.sendEmail(reply(record as never), `${table}/${id}/reply`);
    return true;
  } catch (err) {
    console.error(`notify-owner: ${table} ${id} reply failed:`, err);
    return false;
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

  await deps.sendEmail(layouts[table](record as never), `${table}/${id}`);
  await deps.markEmailed(table, id);

  const replied = await replyToSender(table, id, record, deps);
  return replied ? "sent" : "sent_without_reply";
}
