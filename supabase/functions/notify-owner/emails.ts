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
  replyTo: string;
}

export interface OrderPhotoSummary {
  attached: number;
  smaller: number;
  missing: string[];
  failed?: boolean;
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

export const itemLabel = (item: Pick<OrderItemRecord, "name" | "size">) =>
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

const countPhotos = (count: number) =>
  `${count} ${count === 1 ? "photo" : "photos"}`;

function photoLines(photos: OrderPhotoSummary, name: string) {
  const { attached, smaller, missing, failed } = photos;
  if (failed)
    return [
      `The photos couldn't be attached. Check the admin area, or ask ${name} to send them.`,
    ];
  return [
    attached > 0 &&
      `${countPhotos(attached)} attached. Each file is named after its item.`,
    smaller > 0 &&
      `${countPhotos(smaller)} could only be attached in a smaller size.`,
    missing.length > 0 &&
      `${countPhotos(missing.length)} didn't arrive (${[...new Set(missing)].join(", ")}). You may need to ask ${name} for them.`,
  ].filter((line) => typeof line === "string");
}

export function orderRequestEmail(
  order: OrderRequestRecord,
  photos: OrderPhotoSummary = { attached: 0, smaller: 0, missing: [] }
): Email {
  const name = oneLine(order.customer_name);
  const email = order.customer_email.trim();
  const phone = order.customer_phone?.trim() || "Not given";
  const note = order.note?.trim();
  const aboutPhotos = photoLines(photos, name);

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
    }<h3 style="margin:20px 0 6px">Items requested</h3><table style="border-collapse:collapse;width:100%"><tr><th align="left" style="padding:6px">Item</th><th align="right" style="padding:6px">Qty</th><th align="right" style="padding:6px">Price</th><th align="right" style="padding:6px">Total</th></tr>${itemRows}<tr><td colspan="3" align="right" style="padding:6px;border-top:2px solid #3e2f25"><strong>Total</strong></td><td align="right" style="padding:6px;border-top:2px solid #3e2f25"><strong>${money(
      order.total
    )}</strong></td></tr></table>${
      aboutPhotos.length > 0
        ? `<h3 style="margin:20px 0 6px">Photos</h3><p style="margin:0">${aboutPhotos.map(escapeHtml).join("<br>")}</p>`
        : ""
    }<p style="margin-top:20px">Reply to this email to reach ${escapeHtml(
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
    ...order.items.map(
      (item) =>
        `- ${item.quantity} x ${itemLabel(item)} @ ${money(item.price)} = ${money(
          item.line_total
        )}`
    ),
    `Total: ${money(order.total)}`,
    ...(aboutPhotos.length > 0 ? ["", "Photos:", ...aboutPhotos] : []),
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

export function contactMessageEmail(
  message: Pick<ContactMessageRecord, "name" | "email" | "subject" | "message">,
  photoCount = 0
): Email {
  const name = oneLine(message.name);
  const email = message.email.trim();
  const subject = oneLine(message.subject);
  const photos = photoCount > 0 ? `${countPhotos(photoCount)} attached.` : "";

  const html = layout(
    `New message from ${escapeHtml(name)}`,
    `<table style="border-collapse:collapse">${detailRows([
      ["Name", escapeHtml(name)],
      ["Email", `<a href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a>`],
      ["Subject", escapeHtml(subject || "No subject")],
    ])}</table><h3 style="margin:20px 0 6px">Message</h3><p style="margin:0">${paragraphs(
      message.message
    )}</p>${
      photos ? `<p style="margin-top:20px">${photos}</p>` : ""
    }<p style="margin-top:20px">Reply to this email to reach ${escapeHtml(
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
    ...(photos ? [photos, ""] : []),
    `Reply to this email to reach ${name}.`,
  ].join("\n");

  return {
    subject: subject ? `Message from ${name}: ${subject}` : `Message from ${name}`,
    html,
    text,
    replyTo: email,
  };
}
