import { beforeEach, describe, it, expect, vi } from "vitest";
import {
  type ContactDeps,
  MAX_PER_HOUR,
  MAX_PER_SENDER_PER_HOUR,
  MAX_PHOTO_BYTES,
  photoExtension,
  sendContactWithPhotos,
  toBase64,
} from "../../../supabase/functions/notify-owner/contactPhotos";
import { testPhoto } from "../testPhoto";

const message = {
  name: "Dana",
  email: "dana@example.com",
  subject: "Custom order",
  message: "Like this?",
};

const formWith = (photos: (Blob | string)[], fields = {}) => {
  const form = new FormData();
  Object.entries({ ...message, ...fields }).forEach(([key, value]) =>
    form.append(key, value as string)
  );
  photos.forEach((photo) => form.append("photos", photo));
  return form;
};

const deps = {
  countLastHour: vi.fn<ContactDeps["countLastHour"]>(),
  sendEmail: vi.fn<ContactDeps["sendEmail"]>(),
  saveMessage: vi.fn<ContactDeps["saveMessage"]>(),
};

const send = (form: FormData) => sendContactWithPhotos(form, deps);

beforeEach(() => {
  deps.countLastHour.mockReset().mockResolvedValue(0);
  deps.sendEmail.mockReset().mockResolvedValue(undefined);
  deps.saveMessage.mockReset().mockResolvedValue(undefined);
});

describe("sendContactWithPhotos", () => {
  it("emails the message with its photos attached, then saves it", async () => {
    const jpg = await testPhoto("../../secret.exe", 20, 20, "image/jpeg");
    const png = await testPhoto("b.png");

    const result = await send(formWith([jpg, png]));

    expect(result).toEqual({ status: 200, body: { result: "sent" } });
    const [email, , attachments] = deps.sendEmail.mock.calls[0];
    expect(email.subject).toBe("Message from Dana: Custom order");
    expect(email.replyTo).toBe("dana@example.com");
    expect(email.text).toContain("2 photos attached.");
    expect(attachments.map((a) => a.filename)).toEqual([
      "photo-1.jpg",
      "photo-2.png",
    ]);
    const sent = await (
      await fetch(`data:image/jpeg;base64,${attachments[0].content}`)
    ).arrayBuffer();
    expect(new Uint8Array(sent)).toEqual(
      new Uint8Array(await jpg.arrayBuffer())
    );
    expect(deps.saveMessage).toHaveBeenCalledWith(message);
  });

  it.each([
    ["no photos", [], "no_photos"],
    ["text in place of a photo", ["hello"], "not_a_photo"],
    [
      "a file that only claims to be a photo",
      [new File(["<script>"], "a.jpg", { type: "image/jpeg" })],
      "not_a_photo",
    ],
    [
      "an SVG",
      [new File(["<svg></svg>"], "a.svg", { type: "image/svg+xml" })],
      "not_a_photo",
    ],
  ])("refuses %s", async (_name, photos, error) => {
    const result = await send(formWith(photos));

    expect(result).toEqual({ status: 400, body: { error } });
    expect(deps.sendEmail).not.toHaveBeenCalled();
  });

  it("refuses more than four photos", async () => {
    const photo = await testPhoto();

    const result = await send(formWith(Array(5).fill(photo)));

    expect(result.body).toEqual({ error: "too_many_photos" });
    expect(deps.sendEmail).not.toHaveBeenCalled();
  });

  it("refuses a photo that's too large", async () => {
    const huge = new Uint8Array(MAX_PHOTO_BYTES + 1);
    huge.set([0xff, 0xd8, 0xff]);

    const result = await send(formWith([new Blob([huge])]));

    expect(result).toEqual({ status: 413, body: { error: "photo_too_large" } });
    expect(deps.sendEmail).not.toHaveBeenCalled();
  });

  it.each([
    { name: " " },
    { email: "not-an-email" },
    { email: "a@example.com, b@example.com" },
    { message: "" },
    { message: "x".repeat(5001) },
  ])("refuses details the database wouldn't accept: %o", async (fields) => {
    const result = await send(formWith([await testPhoto()], fields));

    expect(result.body).toEqual({ error: "invalid_message" });
    expect(deps.sendEmail).not.toHaveBeenCalled();
  });

  it.each([
    ["one sender", 0, MAX_PER_SENDER_PER_HOUR],
    ["everyone together", MAX_PER_HOUR, 0],
  ])("stops too many messages from %s", async (_name, everyone, sender) => {
    deps.countLastHour.mockImplementation(async (email) =>
      email ? sender : everyone
    );

    const result = await send(formWith([await testPhoto()]));

    expect(result.status).toBe(429);
    expect(deps.sendEmail).not.toHaveBeenCalled();
  });

  it("doesn't save the message as sent when the email fails", async () => {
    deps.sendEmail.mockRejectedValue(new Error("Resend 500"));

    await expect(send(formWith([await testPhoto()]))).rejects.toThrow(
      "Resend 500"
    );
    expect(deps.saveMessage).not.toHaveBeenCalled();
  });

  it("still counts as sent when only the saved copy fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    deps.saveMessage.mockRejectedValue(new Error("db down"));

    expect((await send(formWith([await testPhoto()]))).status).toBe(200);
  });

  it("uses the same key for a repeat and a new one for a change", async () => {
    const photo = await testPhoto();
    await send(formWith([photo]));
    await send(formWith([photo]));
    await send(formWith([photo], { message: "Or this?" }));
    await send(formWith([await testPhoto("c.png", 50, 50)]));

    const keys = deps.sendEmail.mock.calls.map(([, key]) => key);
    expect(keys[1]).toBe(keys[0]);
    expect(new Set(keys).size).toBe(3);
  });
});

describe("photo files", () => {
  it("recognises JPG, PNG and WebP by their contents", async () => {
    const extension = async (type: string) =>
      photoExtension(
        new Uint8Array(await (await testPhoto("a", 5, 5, type)).arrayBuffer())
      );

    expect(await extension("image/jpeg")).toBe("jpg");
    expect(await extension("image/png")).toBe("png");
    expect(await extension("image/webp")).toBe("webp");
    expect(photoExtension(new Uint8Array())).toBeNull();
  });

  it("encodes files longer than one chunk", () => {
    const bytes = new Uint8Array(60000).map((_, i) => i % 251);

    const decoded = Uint8Array.from(atob(toBase64(bytes)), (c) =>
      c.charCodeAt(0)
    );
    expect(decoded).toEqual(bytes);
  });
});
