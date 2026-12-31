import { type Email, contactMessageEmail } from "./emails.ts";

export const MAX_PHOTOS = 4;
export const MAX_PHOTO_BYTES = 4 * 1024 * 1024;
export const MAX_COPY_BYTES = 400 * 1024;
export const MAX_REQUEST_BYTES =
  MAX_PHOTOS * (MAX_PHOTO_BYTES + MAX_COPY_BYTES) + 64 * 1024;
export const MAX_PER_HOUR = 20;
export const MAX_PER_SENDER_PER_HOUR = 5;

export interface Attachment {
  filename: string;
  content: string;
}

export interface ContactMessage {
  name: string;
  email: string;
  subject: string;
  message: string;
}

export interface ContactDeps {
  countLastHour: (senderEmail?: string) => Promise<number>;
  sendEmail: (
    email: Email,
    idempotencyKey: string,
    attachments: Attachment[]
  ) => Promise<void>;
  saveMessage: (message: ContactMessage) => Promise<void>;
}

export interface ContactResult {
  status: number;
  body: { result: "sent" } | { error: string };
}

const refuse = (status: number, error: string): ContactResult => ({
  status,
  body: { error },
});

// Goes by the file's contents, since its name and stated type can be faked.
export function photoExtension(bytes: Uint8Array) {
  const text = (from: number, to: number) =>
    String.fromCharCode(...bytes.subarray(from, to));
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpg";
  if (text(0, 8) === "\x89PNG\r\n\x1a\n") return "png";
  if (text(0, 4) === "RIFF" && text(8, 12) === "WEBP") return "webp";
  return null;
}

export function toBase64(bytes: Uint8Array) {
  const CHUNK = 3 * 8192;
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += CHUNK) {
    parts.push(btoa(String.fromCharCode(...bytes.subarray(i, i + CHUNK))));
  }
  return parts.join("");
}

// The same message sent twice gets the same key, so Resend emails it once.
async function idempotencyKey(message: ContactMessage, photos: Uint8Array[]) {
  const digest = async (data: BufferSource) =>
    [...new Uint8Array(await crypto.subtle.digest("SHA-256", data))]
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("");
  const hashes = await Promise.all(
    photos.map((bytes) => digest(bytes as BufferSource))
  );
  const all = new TextEncoder().encode(JSON.stringify([message, hashes]));
  return `contact-photos/${await digest(all)}`;
}

function readMessage(form: FormData): ContactMessage | null {
  const field = (key: string) => {
    const value = form.get(key);
    return typeof value === "string" ? value.trim() : "";
  };
  const message = {
    name: field("name"),
    email: field("email"),
    subject: field("subject"),
    message: field("message"),
  };
  const fits = (value: string, min: number, max: number) =>
    value.length >= min && value.length <= max;
  const valid =
    fits(message.name, 1, 200) &&
    fits(message.email, 3, 320) &&
    /^[^\s@<>,;]+@[^\s@<>,;]+$/.test(message.email) &&
    fits(message.subject, 0, 300) &&
    fits(message.message, 1, 5000);
  return valid ? message : null;
}

export async function sendContactWithPhotos(
  form: FormData,
  deps: ContactDeps
): Promise<ContactResult> {
  const message = readMessage(form);
  if (!message) return refuse(400, "invalid_message");

  const files = form.getAll("photos");
  if (files.length === 0) return refuse(400, "no_photos");
  if (files.length > MAX_PHOTOS) return refuse(400, "too_many_photos");

  const photos: Uint8Array[] = [];
  const attachments: Attachment[] = [];
  for (const file of files) {
    if (typeof file === "string") return refuse(400, "not_a_photo");
    if (file.size > MAX_PHOTO_BYTES) return refuse(413, "photo_too_large");
    const bytes = new Uint8Array(await file.arrayBuffer());
    const extension = photoExtension(bytes);
    if (!extension) return refuse(400, "not_a_photo");
    photos.push(bytes);
    attachments.push({
      filename: `photo-${photos.length}.${extension}`,
      content: toBase64(bytes),
    });
  }

  const [everyone, sender] = await Promise.all([
    deps.countLastHour(),
    deps.countLastHour(message.email),
  ]);
  if (everyone >= MAX_PER_HOUR || sender >= MAX_PER_SENDER_PER_HOUR) {
    return refuse(429, "too_many_messages");
  }

  // Emailed first, because the full photos aren't kept anywhere. If this
  // fails, the visitor is told and can send it again.
  await deps.sendEmail(
    contactMessageEmail(message, photos.length),
    await idempotencyKey(message, photos),
    attachments
  );
  try {
    await deps.saveMessage(message);
  } catch (err) {
    console.error("notify-owner: contact photos emailed but not saved:", err);
  }
  return { status: 200, body: { result: "sent" } };
}
