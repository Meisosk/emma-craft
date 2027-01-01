import {
  type Attachment,
  type ContactMessage,
  MAX_REQUEST_BYTES,
  sendContactWithPhotos,
} from "./contactPhotos.ts";
import type { Email } from "./emails.ts";
import {
  type LinkedAttachment,
  type NotifyDeps,
  type NotifyTable,
  notifyOwner,
} from "./notify.ts";
import {
  type AttachDeps,
  type CleanUpDeps,
  type StartDeps,
  cleanUpOrderPhotos,
  isOrderId,
  loadOrderPhotos,
  startOrderPhotos,
} from "./orderPhotos.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
const OWNER_EMAIL = Deno.env.get("OWNER_EMAIL");
const EMAIL_FROM =
  Deno.env.get("EMAIL_FROM") ?? "Customized by Emma <onboarding@resend.dev>";
const NOTIFY_OWNER_SECRET = Deno.env.get("NOTIFY_OWNER_SECRET");
const LINK_SECONDS = 60 * 60;
const MAX_ORDER_CALL_BYTES = 64 * 1024;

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

async function storage(path: string, init: RequestInit = {}) {
  const response = await fetch(`${SUPABASE_URL}/storage/v1/object/${path}`, {
    ...init,
    headers: {
      apikey: SERVICE_ROLE_KEY!,
      Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
      "Content-Type": "application/json",
      ...init.headers,
    },
  });
  if (!response.ok) {
    throw new Error(`Storage ${response.status}: ${await response.text()}`);
  }
  return response;
}

const loadRows = async (orderId: string) =>
  (await database(`order_photos?order_id=eq.${orderId}`)).json();

const startDeps: StartDeps = {
  loadOrder: (id) => loadRecord("order_requests", id),
  loadRows,
  countCopies: () => countRows("order_photos?select=id&path=not.is.null"),
  countOriginals: () =>
    countRows("order_photos?select=id&original_path=not.is.null"),
  addRows: async (rows) => {
    await database("order_photos", {
      method: "POST",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify(rows),
    });
  },
  signUpload: async (bucket, path) => {
    const response = await storage(`upload/sign/${bucket}/${path}`, {
      method: "POST",
      body: "{}",
    });
    const { url } = await response.json();
    const token = new URL(url, SUPABASE_URL).searchParams.get("token");
    if (!token) throw new Error("Storage gave no upload token");
    return { path, token };
  },
};

const attachDeps: AttachDeps = {
  loadRows,
  listFiles: async (bucket, orderId) => {
    const response = await storage(`list/${bucket}`, {
      method: "POST",
      body: JSON.stringify({ prefix: orderId, limit: 100 }),
    });
    const files: { name: string; metadata: { size: number } | null }[] =
      await response.json();
    return new Map(
      files.map(({ name, metadata }) => [
        `${orderId}/${name}`,
        metadata?.size ?? 0,
      ])
    );
  },
  readStart: async (bucket, path) => {
    const response = await storage(`${bucket}/${path}`, {
      headers: { Range: "bytes=0-15" },
    });
    const reader = response.body!.getReader();
    const { value } = await reader.read();
    await reader.cancel();
    return value ?? new Uint8Array();
  },
  signDownload: async (bucket, path) => {
    const response = await storage(`sign/${bucket}/${path}`, {
      method: "POST",
      body: JSON.stringify({ expiresIn: LINK_SECONDS }),
    });
    const { signedURL } = await response.json();
    return `${SUPABASE_URL}/storage/v1${signedURL}`;
  },
};

const callDatabase = async (name: string) =>
  (await database(`rpc/${name}`, { method: "POST", body: "{}" })).json();

const cleanUpDeps: CleanUpDeps = {
  expiredOriginals: () => callDatabase("expired_order_originals"),
  expiredPhotos: () => callDatabase("expired_order_photos"),
  removeFiles: async (bucket, paths) => {
    await storage(bucket, {
      method: "DELETE",
      body: JSON.stringify({ prefixes: paths }),
    });
  },
  forgetOriginals: async (ids) => {
    await database(`order_photos?id=in.(${ids.join(",")})`, {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({ original_path: null }),
    });
  },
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
  attachments?: Attachment[] | LinkedAttachment[]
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
  if (response.ok) return;
  const problem = await response.text();
  // This key was already used for an email with other photo links, so it's out.
  if (problem.includes("invalid_idempotent_request")) return;
  throw new Error(`Resend ${response.status}: ${problem}`);
}

const notifyDeps: NotifyDeps = {
  loadRecord,
  loadPhotos: (order) => loadOrderPhotos(order, attachDeps),
  sendEmail,
  markEmailed,
};

// From the database: a saved message, an order that wasn't emailed yet, or the
// clean-up.
async function handleDatabaseCall(req: Request) {
  try {
    const { task, table, id } = await req.json();
    if (task === "clean_up_order_photos") {
      const removed = await cleanUpOrderPhotos(cleanUpDeps);
      console.log("notify-owner: old order photos deleted:", removed);
      return Response.json({ removed });
    }
    const result = await notifyOwner(table, String(id), notifyDeps);
    console.log(`notify-owner: ${table} ${id} ${result}`);
    return Response.json({ result });
  } catch (err) {
    console.error("notify-owner failed:", err);
    return Response.json({ error: String(err) }, { status: 500 });
  }
}

// From the browser, right after an order is saved. With photos, it gives links
// to upload them. Without, everything is uploaded and the email can go out.
async function handleOrder(req: Request) {
  const length = Number(req.headers.get("content-length"));
  if (length > MAX_ORDER_CALL_BYTES) return reply(413, { error: "too_large" });

  try {
    const { order_id: id, photos } = (await req.json().catch(() => null)) ?? {};
    if (!isOrderId(id)) return reply(400, { error: "invalid_order" });
    if (Array.isArray(photos)) {
      const { status, body } = await startOrderPhotos(id, photos, startDeps);
      return reply(status, body);
    }
    const result = await notifyOwner("order_requests", id, notifyDeps);
    console.log(`notify-owner: order_requests ${id} ${result}`);
    return reply(200, { result });
  } catch (err) {
    console.error("notify-owner: order failed:", err);
    return reply(502, { error: "not_sent" });
  }
}

// From the contact form, open to anyone. The photos aren't stored, so they
// can't come through the trigger.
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
    return reply(status, body);
  } catch (err) {
    console.error("notify-owner: contact photos failed:", err);
    return reply(502, { error: "not_sent" });
  }
}

function handlerFor(req: Request) {
  const secret = req.headers.get("x-notify-secret");
  if (secret !== null)
    return NOTIFY_OWNER_SECRET && secret === NOTIFY_OWNER_SECRET
      ? handleDatabaseCall
      : null;
  if (req.method !== "POST") return null;
  const type = req.headers.get("content-type") ?? "";
  if (type.startsWith("multipart/form-data")) return handleContactPhotos;
  return type.startsWith("application/json") ? handleOrder : null;
}

Deno.serve((req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }
  const handler = handlerFor(req);
  if (!handler) return new Response("Unauthorized", { status: 401 });
  if (!RESEND_API_KEY || !OWNER_EMAIL || !SUPABASE_URL || !SERVICE_ROLE_KEY) {
    console.error("RESEND_API_KEY and OWNER_EMAIL must be set");
    return reply(500, { error: "not_configured" });
  }
  return handler(req);
});
