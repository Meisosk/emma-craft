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

export interface OrderPhotoFile {
  item: string;
  filename: string;
  preview?: string;
}

export interface OrderPhotoSummary {
  files: OrderPhotoFile[];
  smaller: number;
  missing: string[];
  failed?: boolean;
}

const SHOP_NAME = "Customized by Emma";
const ADMIN_URL = "https://customizedbyemma.netlify.app/admin";
const PHOTO_COUNT = /\s*\((\d+) photos?\)$/;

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

const unitLabels = (item: OrderItemRecord) =>
  Array.from({ length: item.quantity }, (_, i) => `${itemLabel(item)} #${i + 1}`);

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
  const { smaller, missing, failed } = photos;
  if (failed)
    return [
      `The photos couldn't be attached. Check the admin area, or ask ${name} to send them.`,
    ];
  return [
    smaller > 0 &&
      `${countPhotos(smaller)} could only be attached in a smaller size.`,
    missing.length > 0 &&
      `${countPhotos(missing.length)} didn't arrive (${[...new Set(missing)].join(", ")}). You may need to ask ${name} for them.`,
  ].filter((line) => typeof line === "string");
}

// The site puts what was asked for on each item at the top of the order's note,
// a line for each, then a blank line and the customer's own note.
function splitNote(order: OrderRequestRecord) {
  const labels = order.items.flatMap((item) => [
    itemLabel(item),
    ...unitLabels(item),
  ]);
  const wishes = new Map<string, string>();
  const whole = (order.note ?? "").replace(/\r\n?/g, "\n").trim();
  const [top, ...rest] = whole.split("\n\n");
  let current: string | undefined;
  for (const line of top.split("\n")) {
    const label = labels.find(
      (one) => !wishes.has(one) && line.startsWith(`${one}: `)
    );
    if (label) {
      current = label;
      wishes.set(label, line.slice(label.length + 2));
    } else if (current) {
      wishes.set(current, `${wishes.get(current)}\n${line}`);
    } else {
      return { wishes, note: whole };
    }
  }
  return { wishes, note: rest.join("\n\n").trim() };
}

function itemRequests(
  item: OrderItemRecord,
  wishes: Map<string, string>,
  photos: OrderPhotoSummary
) {
  return [itemLabel(item), ...unitLabels(item)].flatMap((label, i) => {
    const wish = wishes.get(label) ?? "";
    const files = photos.files.filter((file) => file.item === label);
    const chosen = Number(wish.match(PHOTO_COUNT)?.[1] ?? 0);
    const text = wish.replace(PHOTO_COUNT, "").trim();
    const lost = Math.max(chosen - files.length, 0);
    if (!text && !lost && files.length === 0) return [];
    return [
      {
        unit: i > 0 ? `#${i}` : "",
        text,
        files,
        lost: lost > 0 ? `${countPhotos(lost)} not attached` : "",
      },
    ];
  });
}

type ItemRequest = ReturnType<typeof itemRequests>[number];

const table = (rows: string, style = "") =>
  `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;${style}">${rows}</table>`;

const section = (content: string) =>
  `<tr><td style="padding:20px 24px;border-top:1px solid #eadfd6">${content}</td></tr>`;

const priceLine = (label: string, price: string, size: number) =>
  table(
    `<tr><td style="font-size:${size}px;font-weight:bold">${label}</td><td align="right" valign="top" style="padding-left:16px;font-size:${size}px;font-weight:bold">${price}</td></tr>`,
    "width:100%"
  );

const photoRow = ({ filename, preview }: OrderPhotoFile) =>
  `<tr>${
    preview
      ? `<td width="96" style="padding:8px 12px 0 0"><img src="cid:${preview}" width="96" alt="" style="display:block;width:96px;height:auto;border-radius:4px"></td>`
      : ""
  }<td style="padding-top:8px;font-size:14px;color:#6b5a51">${escapeHtml(filename)}</td></tr>`;

function requestHtml({ unit, text, files, lost }: ItemRequest) {
  const body = [
    text && paragraphs(text),
    files.length > 0 && table(files.map(photoRow).join("")),
    lost && `<div style="font-size:14px;color:#9a3412">${lost}</div>`,
  ]
    .filter(Boolean)
    .join("");
  const number = unit
    ? `<td width="36" valign="top" style="padding-top:12px;font-weight:bold">${unit}</td>`
    : "";
  return `<tr>${number}<td valign="top" style="padding-top:12px">${body}</td></tr>`;
}

const button = (href: string, label: string, filled: boolean) =>
  `<td style="border:1px solid #7a5a4b;border-radius:4px;${
    filled ? "background:#7a5a4b" : ""
  }"><a href="${href}" style="display:inline-block;padding:12px 18px;font-weight:bold;text-decoration:none;color:${
    filled ? "#ffffff" : "#7a5a4b"
  }">${label}</a></td>`;

const contact = (label: string, href: string, value: string) =>
  `<span style="display:inline-block;margin-right:24px">${label}: <a href="${href}" style="color:#7a5a4b">${escapeHtml(value)}</a></span>`;

const sentAt = (date: string) =>
  new Date(date)
    .toLocaleString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      timeZone: "America/New_York",
    })
    .replace(/\s/g, " ");

export function orderRequestEmail(
  order: OrderRequestRecord,
  photos: OrderPhotoSummary = { files: [], smaller: 0, missing: [] }
): Email {
  const name = oneLine(order.customer_name);
  const firstName = name.split(" ")[0];
  const email = order.customer_email.trim();
  const phone = order.customer_phone?.trim();
  const mailto = `mailto:${email.replace(/[^\w.@+-]/g, encodeURIComponent)}`;
  const replyLink = `${mailto}?subject=${encodeURIComponent(`Your order from ${SHOP_NAME}`)}`;
  const { wishes, note } = splitNote(order);
  const items = order.items.map((item) => ({
    item,
    requests: itemRequests(item, wishes, photos),
    each: `${item.quantity} at ${money(item.price)}${item.quantity > 1 ? " each" : ""}`,
  }));
  const warnings = photoLines(photos, name);
  const pieces = order.items.reduce((sum, { quantity }) => sum + quantity, 0);
  const summary = `${pieces} ${pieces === 1 ? "piece" : "pieces"}, ${money(order.total)}. Sent ${sentAt(order.created_at)}.`;
  const footer = [
    photos.files.length > 0 &&
      "The full-size photos are attached, each named after its item.",
    `Order ${order.id.slice(0, 8)}.`,
  ]
    .filter(Boolean)
    .join(" ");

  const sections = [
    contact("Email", mailto, email) +
      (phone
        ? contact("Phone", `tel:${phone.replace(/[^\d+]/g, "")}`, phone)
        : ""),
    ...items.map(
      ({ item, requests, each }) =>
        `${priceLine(escapeHtml(itemLabel(item)), money(item.line_total), 17)}<div style="color:#6b5a51">${each}</div>${
          requests.length > 0 ? table(requests.map(requestHtml).join("")) : ""
        }`
    ),
    priceLine("Total", money(order.total), 19),
    note && `<strong>Note from ${escapeHtml(firstName)}</strong><br>${paragraphs(note)}`,
    warnings.length > 0 &&
      `<strong>About the photos</strong><br>${warnings.map(escapeHtml).join("<br>")}`,
    table(
      `<tr>${button(replyLink, `Reply to ${escapeHtml(firstName)}`, true)}<td width="12"></td>${button(ADMIN_URL, "Open in admin", false)}</tr>`
    ),
  ];

  const html = `<div style="background:#f4efeb;padding:24px 12px;font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#3e2f28">${table(
    `<tr><td style="padding:22px 24px;background:#f7eee8;border-radius:6px 6px 0 0"><div style="font-size:14px;color:#6b5a51">${SHOP_NAME}</div><h1 style="margin:4px 0 6px;font-family:Georgia,serif;font-size:25px;line-height:1.25">New order from ${escapeHtml(
      name
    )}</h1>${summary}</td></tr>${sections.filter((one) => typeof one === "string" && one).map((one) => section(one as string)).join("")}`,
    "width:100%;max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #eadfd6;border-radius:6px"
  )}<p style="max-width:600px;margin:14px auto 0;font-size:13px;color:#6b5a51">${footer}</p></div>`;

  const text = [
    `New order from ${name}`,
    summary,
    "",
    `Email: ${email}`,
    `Phone: ${phone || "Not given"}`,
    ...items.flatMap(({ item, requests, each }) => [
      "",
      `${itemLabel(item)}: ${money(item.line_total)} (${each})`,
      ...requests.flatMap(({ unit, text, files, lost }) =>
        [
          [unit, text].filter(Boolean).join(" "),
          ...files.map(({ filename }) => `Photo: ${filename}`),
          lost,
        ].filter(Boolean)
      ),
    ]),
    "",
    `Total: ${money(order.total)}`,
    ...(note ? ["", `Note from ${firstName}:`, note] : []),
    ...(warnings.length > 0 ? ["", "About the photos:", ...warnings] : []),
    "",
    `Reply to this email to reach ${name}.`,
    `Admin area: ${ADMIN_URL}`,
    footer,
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
