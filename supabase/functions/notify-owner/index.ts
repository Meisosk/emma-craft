import {
  type Attachment,
  type ContactMessage,
  MAX_REQUEST_BYTES,
  sendContactWithPhotos,
} from "./contactPhotos.ts";
import type { Email } from "./emails.ts";
import { type NotifyTable, notifyOwner } from "./notify.ts";
import {
  type CleanUpDeps,
  type OrderPhotoDeps,
  cleanUpOrderPhotos,
  saveOrderPhotos,
} from "./orderPhotos.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
const OWNER_EMAIL = Deno.env.get("OWNER_EMAIL");
const EMAIL_FROM =
  Deno.env.get("EMAIL_FROM") ?? "Customized by Emma <onboarding@resend.dev>";
const NOTIFY_OWNER_SECRET = Deno.env.get("NOTIFY_OWNER_SECRET");

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const reply = (status: number, body: unknown) =>
  Response.json(body, { status, headers: CORS_HEADERS });

async function database(path: string, init: RequestInit = {}) {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: SERVICE_ROLE_KEY!,
      Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
      "Content-Type": "application/json",
      ...init.headers,
    },
  });
  if (!response.ok) {
    throw new Error(`Database ${response.status}: ${await response.text()}`);
  }
  return response;
}

const rowPath = (table: NotifyTable, id: string) =>
  `${table}?id=eq.${encodeURIComponent(id)}`;

async function loadRecord(table: NotifyTable, id: string) {
  const rows = await (await database(rowPath(table, id))).json();
  return rows[0] ?? null;
}

async function markEmailed(table: NotifyTable, id: string) {
  await database(rowPath(table, id), {
    method: "PATCH",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify({ email_sent: true }),
  });
}

async function countRows(path: string) {
  const response = await database(path, {
    method: "HEAD",
    headers: { Prefer: "count=exact" },
  });
  const total = Number(response.headers.get("content-range")?.split("/")[1]);
  if (Number.isNaN(total)) throw new Error("Database gave no count");
  return total;
}

function countLastHour(senderEmail?: string) {
  const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const query = new URLSearchParams({
    select: "id",
    created_at: `gte.${since}`,
    ...(senderEmail && { email: `eq.${senderEmail}` }),
  });
  return countRows(`contact_messages?${query}`);
}

// Saved as already emailed, so the trigger's call doesn't email it again.
async function saveMessage(message: ContactMessage) {
  await database("contact_messages", {
    method: "POST",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify({ ...message, email_sent: true }),
  });
}

async function storage(path: string, init: RequestInit) {
  const response = await fetch(`${SUPABASE_URL}/storage/v1/object/${path}`, {
    ...init,
    headers: {
      apikey: SERVICE_ROLE_KEY!,
      Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
      ...init.headers,
    },
  });
  if (!response.ok) {
    throw new Error(`Storage ${response.status}: ${await response.text()}`);
  }
}

const orderPhotoDeps: OrderPhotoDeps = {
  loadOrder: (id) => loadRecord("order_requests", id),
  countPhotos: () => countRows("order_photos?select=id&path=not.is.null"),
  addRows: async (rows) => {
    await database("order_photos", {
      method: "POST",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify(rows),
    });
  },
  uploadFile: (path, bytes) =>
    storage(`order-photos/${path}`, {
      method: "POST",
      headers: { "Content-Type": "image/jpeg" },
      body: bytes as BodyInit,
    }),
};

const cleanUpDeps: CleanUpDeps = {
  expiredPhotos: async () =>
    (
      await database("rpc/expired_order_photos", { method: "POST", body: "{}" })
    ).json(),
  removeFiles: (paths) =>
    storage("order-photos", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prefixes: paths }),
    }),
  removeRows: async (ids) => {
    await database(`order_photos?id=in.(${ids.join(",")})`, {
      method: "DELETE",
      headers: { Prefer: "return=minimal" },
    });
  },
};

async function sendEmail(
  email: Email,
  idempotencyKey: string,
  attachments?: Attachment[]
) {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${RESEND_API_KEY}`,
      "Content-Type": "application/json",
      "Idempotency-Key": idempotencyKey,
    },
    body: JSON.stringify({
      from: EMAIL_FROM,
      to: [OWNER_EMAIL],
      reply_to: email.replyTo,
      subject: email.subject,
      html: email.html,
      text: email.text,
      attachments,
    }),
  });
  if (!response.ok) {
    throw new Error(`Resend ${response.status}: ${await response.text()}`);
  }
}

// From the database: a row that was just saved, or the daily clean-up.
async function handleDatabaseCall(req: Request) {
  try {
    const { task, table, id } = await req.json();
    if (task === "clean_up_order_photos") {
      const removed = await cleanUpOrderPhotos(cleanUpDeps);
      console.log(`notify-owner: ${removed} old order photos deleted`);
      return Response.json({ removed });
    }
    const result = await notifyOwner(table, String(id), {
      loadRecord,
      sendEmail,
      markEmailed,
    });
    console.log(`notify-owner: ${table} ${id} ${result}`);
    return Response.json({ result });
  } catch (err) {
    console.error("notify-owner failed:", err);
    return Response.json({ error: String(err) }, { status: 500 });
  }
}

// The photos are already emailed, so a problem here is only logged.
async function keepOrderPhotos(form: FormData) {
  try {
    const result = await saveOrderPhotos(form, orderPhotoDeps);
    if (result !== "no_order")
      console.log(`notify-owner: order photos ${result}`);
  } catch (err) {
    console.error("notify-owner: order photos emailed but not saved:", err);
  }
}

// From the contact form or an order, open to anyone. The full photos aren't
// stored, so they can't come through the trigger.
async function handleContactPhotos(req: Request) {
  const length = Number(req.headers.get("content-length"));
  if (!length) return reply(411, { error: "length_required" });
  if (length > MAX_REQUEST_BYTES) return reply(413, { error: "too_large" });

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return reply(400, { error: "invalid_message" });
  }

  try {
    const { status, body } = await sendContactWithPhotos(form, {
      countLastHour,
      sendEmail,
      saveMessage,
    });
    if (status === 200) await keepOrderPhotos(form);
    return reply(status, body);
  } catch (err) {
    console.error("notify-owner: contact photos failed:", err);
    return reply(502, { error: "not_sent" });
  }
}

const isPhotoForm = (req: Request) =>
  req.method === "POST" &&
  !req.headers.has("x-notify-secret") &&
  !!req.headers.get("content-type")?.startsWith("multipart/form-data");

Deno.serve((req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }
  const fromForm = isPhotoForm(req);
  if (
    !fromForm &&
    (!NOTIFY_OWNER_SECRET ||
      req.headers.get("x-notify-secret") !== NOTIFY_OWNER_SECRET)
  ) {
    return new Response("Unauthorized", { status: 401 });
  }
  if (!RESEND_API_KEY || !OWNER_EMAIL || !SUPABASE_URL || !SERVICE_ROLE_KEY) {
    console.error("RESEND_API_KEY and OWNER_EMAIL must be set");
    return reply(500, { error: "not_configured" });
  }
  return fromForm ? handleContactPhotos(req) : handleDatabaseCall(req);
});
