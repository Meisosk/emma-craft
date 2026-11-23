import type { Email } from "./emails.ts";
import { type NotifyTable, notifyOwner } from "./notify.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
const OWNER_EMAIL = Deno.env.get("OWNER_EMAIL");
const EMAIL_FROM =
  Deno.env.get("EMAIL_FROM") ?? "Customized by Emma <onboarding@resend.dev>";
const NOTIFY_OWNER_SECRET = Deno.env.get("NOTIFY_OWNER_SECRET");

async function database(
  table: NotifyTable,
  id: string,
  init: RequestInit = {}
) {
  const response = await fetch(
    `${SUPABASE_URL}/rest/v1/${table}?id=eq.${encodeURIComponent(id)}`,
    {
      ...init,
      headers: {
        apikey: SERVICE_ROLE_KEY!,
        Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
        "Content-Type": "application/json",
        ...init.headers,
      },
    }
  );
  if (!response.ok) {
    throw new Error(`Database ${response.status}: ${await response.text()}`);
  }
  return response;
}

async function loadRecord(table: NotifyTable, id: string) {
  const rows = await (await database(table, id)).json();
  return rows[0] ?? null;
}

async function markEmailed(table: NotifyTable, id: string) {
  await database(table, id, {
    method: "PATCH",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify({ email_sent: true }),
  });
}

async function sendEmail(email: Email, idempotencyKey: string) {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${RESEND_API_KEY}`,
      "Content-Type": "application/json",
      "Idempotency-Key": idempotencyKey,
    },
    body: JSON.stringify({
      from: EMAIL_FROM,
      to: [email.to ?? OWNER_EMAIL],
      reply_to: email.replyTo ?? OWNER_EMAIL,
      subject: email.subject,
      html: email.html,
      text: email.text,
    }),
  });
  if (!response.ok) {
    throw new Error(`Resend ${response.status}: ${await response.text()}`);
  }
}

Deno.serve(async (req) => {
  if (
    !NOTIFY_OWNER_SECRET ||
    req.headers.get("x-notify-secret") !== NOTIFY_OWNER_SECRET
  ) {
    return new Response("Unauthorized", { status: 401 });
  }
  if (!RESEND_API_KEY || !OWNER_EMAIL || !SUPABASE_URL || !SERVICE_ROLE_KEY) {
    console.error("RESEND_API_KEY and OWNER_EMAIL must be set");
    return new Response("Not configured", { status: 500 });
  }

  try {
    const { table, id } = await req.json();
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
});
