export interface OrderItemRecord {
  product_id: string;
  name: string;
  size: string | null;
  price: number;
  quantity: number;
  line_total: number;
}

export interface OrderRequestRecord {
  id: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string | null;
  note: string | null;
  items: OrderItemRecord[];
  total: number;
  email_sent: boolean;
  created_at: string;
}

export interface ContactMessageRecord {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  email_sent: boolean;
  created_at: string;
}

export interface Email {
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
  to?: string;
}

const SHOP_NAME = "Customized by Emma";

const money = (value: number) => `$${Number(value).toFixed(2)}`;

const oneLine = (value: string) => value.replace(/\s+/g, " ").trim();

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const paragraphs = (value: string) =>
  escapeHtml(value.trim()).replace(/\r?\n/g, "<br>");

const itemLabel = (item: OrderItemRecord) =>
  item.size ? `${item.name} (${item.size})` : item.name;

function detailRows(rows: [string, string][]) {
  return rows
    .map(
      ([label, value]) =>
        `<tr><td style="padding:4px 12px 4px 0;color:#6b5b4e">${label}</td><td style="padding:4px 0">${value}</td></tr>`
    )
    .join("");
}

function layout(heading: string, body: string) {
  return `<div style="font-family:Arial,sans-serif;color:#3e2f25;max-width:560px"><h2 style="margin:0 0 16px">${heading}</h2>${body}<p style="margin-top:24px;color:#8a7a6d;font-size:13px">Sent by the ${SHOP_NAME} website.</p></div>`;
}

function itemsTable(order: OrderRequestRecord) {
  const itemRows = order.items
    .map(
      (item) =>
        `<tr><td style="padding:6px;border-top:1px solid #eadfd6">${escapeHtml(
          itemLabel(item)
        )}</td><td align="right" style="padding:6px;border-top:1px solid #eadfd6">${
          item.quantity
        }</td><td align="right" style="padding:6px;border-top:1px solid #eadfd6">${money(
          item.price
        )}</td><td align="right" style="padding:6px;border-top:1px solid #eadfd6">${money(
          item.line_total
        )}</td></tr>`
    )
    .join("");

  return `<table style="border-collapse:collapse;width:100%"><tr><th align="left" style="padding:6px">Item</th><th align="right" style="padding:6px">Qty</th><th align="right" style="padding:6px">Price</th><th align="right" style="padding:6px">Total</th></tr>${itemRows}<tr><td colspan="3" align="right" style="padding:6px;border-top:2px solid #3e2f25"><strong>Total</strong></td><td align="right" style="padding:6px;border-top:2px solid #3e2f25"><strong>${money(
    order.total
  )}</strong></td></tr></table>`;
}

function itemLines(order: OrderRequestRecord) {
  return [
    ...order.items.map(
      (item) =>
        `- ${item.quantity} x ${itemLabel(item)} @ ${money(item.price)} = ${money(
          item.line_total
        )}`
    ),
    `Total: ${money(order.total)}`,
  ];
}

export function orderRequestEmail(order: OrderRequestRecord): Email {
  const name = oneLine(order.customer_name);
  const email = order.customer_email.trim();
  const phone = order.customer_phone?.trim() || "Not given";
  const note = order.note?.trim();

  const html = layout(
    `New order request from ${escapeHtml(name)}`,
    `<table style="border-collapse:collapse">${detailRows([
      ["Name", escapeHtml(name)],
      ["Email", `<a href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a>`],
      ["Phone", escapeHtml(phone)],
    ])}</table>${
      note
        ? `<h3 style="margin:20px 0 6px">Note</h3><p style="margin:0">${paragraphs(note)}</p>`
        : ""
    }<h3 style="margin:20px 0 6px">Items requested</h3>${itemsTable(
      order
    )}<p style="margin-top:20px">Reply to this email to reach ${escapeHtml(
      name
    )}. The request is also saved in the admin area (request ${escapeHtml(
      order.id
    )}).</p>`
  );

  const text = [
    `New order request from ${name}`,
    "",
    `Name: ${name}`,
    `Email: ${email}`,
    `Phone: ${phone}`,
    ...(note ? ["", "Note:", note] : []),
    "",
    "Items requested:",
    ...itemLines(order),
    "",
    `Reply to this email to reach ${name}. The request is also saved in the admin area (request ${order.id}).`,
  ].join("\n");

  return {
    subject: `New order request from ${name} (${money(order.total)})`,
    html,
    text,
    replyTo: email,
  };
}

export function orderReceivedEmail(order: OrderRequestRecord): Email {
  const name = oneLine(order.customer_name);
  const intro =
    "Thanks for your order request. Emma has it and will be in touch at this email address to confirm the details and arrange payment and pickup. There's nothing to pay online.";
  const outro = "Need to change something? Just reply to this email.";

  const html = layout(
    "We got your order request",
    `<p style="margin:0 0 12px">Hi ${escapeHtml(
      name
    )},</p><p style="margin:0">${intro}</p><h3 style="margin:20px 0 6px">What you asked for</h3>${itemsTable(
      order
    )}<p style="margin-top:20px">${outro}</p>`
  );

  const text = [
    `Hi ${name},`,
    "",
    intro,
    "",
    "What you asked for:",
    ...itemLines(order),
    "",
    outro,
  ].join("\n");

  return {
    subject: `Your ${SHOP_NAME} order request`,
    html,
    text,
    to: order.customer_email.trim(),
  };
}

export function contactMessageEmail(message: ContactMessageRecord): Email {
  const name = oneLine(message.name);
  const email = message.email.trim();
  const subject = oneLine(message.subject);

  const html = layout(
    `New message from ${escapeHtml(name)}`,
    `<table style="border-collapse:collapse">${detailRows([
      ["Name", escapeHtml(name)],
      ["Email", `<a href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a>`],
      ["Subject", escapeHtml(subject || "No subject")],
    ])}</table><h3 style="margin:20px 0 6px">Message</h3><p style="margin:0">${paragraphs(
      message.message
    )}</p><p style="margin-top:20px">Reply to this email to reach ${escapeHtml(
      name
    )}.</p>`
  );

  const text = [
    `New message from ${name}`,
    "",
    `Name: ${name}`,
    `Email: ${email}`,
    `Subject: ${subject || "No subject"}`,
    "",
    message.message.trim(),
    "",
    `Reply to this email to reach ${name}.`,
  ].join("\n");

  return {
    subject: subject ? `Message from ${name}: ${subject}` : `Message from ${name}`,
    html,
    text,
    replyTo: email,
  };
}
