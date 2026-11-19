import { type Email, contactMessageEmail, orderRequestEmail } from "./emails.ts";

export type NotifyTable = "order_requests" | "contact_messages";

export type NotifyResult = "sent" | "already_sent" | "not_found" | "unknown_table";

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

const isNotifyTable = (table: unknown): table is NotifyTable =>
  typeof table === "string" && table in layouts;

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
  return "sent";
}
