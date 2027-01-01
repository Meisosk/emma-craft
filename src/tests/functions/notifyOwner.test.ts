import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  ContactMessageRecord,
  OrderRequestRecord,
  contactMessageEmail,
  orderRequestEmail,
} from "../../../supabase/functions/notify-owner/emails.ts";
import {
  PHOTO_RETRY_MS,
  notifyOwner,
} from "../../../supabase/functions/notify-owner/notify.ts";

const order: OrderRequestRecord = {
  id: "req-1",
  customer_name: "Ann <b>Lee</b>",
  customer_email: "ann@example.com",
  customer_phone: null,
  note: "Blue please\nBy Friday",
  items: [
    {
      product_id: "1",
      name: "Candle",
      size: "8 in",
      price: 12,
      quantity: 2,
      line_total: 24,
    },
    {
      product_id: "2",
      name: "Mug",
      size: null,
      price: 18,
      quantity: 1,
      line_total: 18,
    },
  ],
  total: 42,
  email_sent: false,
  created_at: "2026-11-17T12:00:00Z",
};

const message: ContactMessageRecord = {
  id: "msg-1",
  name: "Ben",
  email: "ben@example.com",
  subject: "Custom\norder",
  message: "Can you make a <blue> one?\nThanks",
  email_sent: false,
  created_at: "2026-11-17T12:00:00Z",
};

describe("order request email", () => {
  it("lists the customer, every item and the total", () => {
    const email = orderRequestEmail(order);

    expect(email.subject).toBe("New order request from Ann <b>Lee</b> ($42.00)");
    expect(email.replyTo).toBe("ann@example.com");
    expect(email.text).toContain("Phone: Not given");
    expect(email.text).toContain(
      "3 pieces, $42.00. Sent Tuesday, November 17 at 7:00 AM."
    );
    expect(email.text).toContain("Candle (8 in): $24.00 (2 at $12.00 each)");
    expect(email.text).toContain("Mug: $18.00 (1 at $18.00)");
    expect(email.text).toContain("Total: $42.00");
    expect(email.text).toContain("Blue please\nBy Friday");
    expect(email.html).toContain("Candle (8 in)");
    expect(email.html).toContain("$42.00");
    expect(email.html).toContain("Blue please<br>By Friday");
    expect(email.html).toContain("Order req-1.");
  });

  it("puts what was asked for and its photos under each item", () => {
    const note =
      "Candle (8 in) #1: For Ann\nwith love (1 photo)\nCandle (8 in) #2: For Ben\nMug: (2 photos)\n\nMug: is a gift\n\nThanks";
    const { text, html } = orderRequestEmail(
      { ...order, note },
      {
        files: [
          {
            item: "Candle (8 in) #1",
            filename: "Candle (8 in) #1 - photo 1.jpg",
            preview: "preview-1",
          },
          { item: "Mug", filename: "Mug - photo 1.png" },
        ],
        smaller: 0,
        missing: [],
      }
    );

    expect(text).toContain(
      [
        "Candle (8 in): $24.00 (2 at $12.00 each)",
        "#1 For Ann\nwith love",
        "Photo: Candle (8 in) #1 - photo 1.jpg",
        "#2 For Ben",
        "",
        "Mug: $18.00 (1 at $18.00)",
        "Photo: Mug - photo 1.png",
        "1 photo not attached",
        "",
        "Total: $42.00",
        "",
        "Note from Ann:",
        "Mug: is a gift\n\nThanks",
      ].join("\n")
    );
    const page = new DOMParser().parseFromString(html, "text/html");
    expect(
      [...page.querySelectorAll("img")].map((img) => [
        img.getAttribute("src"),
        img.closest("tr")!.textContent,
      ])
    ).toEqual([["cid:preview-1", "Candle (8 in) #1 - photo 1.jpg"]]);
  });

  it("ends with buttons to reply and to open the admin area", () => {
    const { html } = orderRequestEmail({
      ...order,
      customer_email: "a&b?cc=x@example.com",
    });
    const page = new DOMParser().parseFromString(html, "text/html");
    const links = [...page.querySelectorAll("a")].slice(-2);

    expect(links.map((link) => link.textContent)).toEqual([
      "Reply to Ann",
      "Open in admin",
    ]);
    expect(links[0].getAttribute("href")).toBe(
      "mailto:a%26b%3Fcc%3Dx@example.com?subject=Your%20order%20from%20Customized%20by%20Emma"
    );
    expect(html.indexOf("Reply to Ann")).toBeGreaterThan(html.indexOf("Blue please"));
  });

  it("shows the whole note when it isn't about the items", () => {
    const note = "Hi!\nMug: make it blue";
    expect(orderRequestEmail({ ...order, note }).text).toContain(
      `Note from Ann:\n${note}`
    );
  });

  it("escapes what the customer typed", () => {
    const email = orderRequestEmail(order);

    expect(email.html).toContain("Ann &lt;b&gt;Lee&lt;/b&gt;");
    expect(email.html).not.toContain("<b>Lee</b>");
  });

  it("says what happened to the photos, if there were any", () => {
    expect(orderRequestEmail(order).text).not.toContain("photos");

    const files = [{ item: "Mug", filename: "Mug - photo 1.jpg" }];
    const some = { files, smaller: 1, missing: ["Mug", "Mug"] };
    const { text, html } = orderRequestEmail(order, some);
    expect(text).toContain("The full-size photos are attached");
    expect(text).toContain("1 photo could only be attached in a smaller size.");
    expect(text).toContain("2 photos didn't arrive (Mug).");
    expect(html).toContain("Mug - photo 1.jpg");
    expect(html).not.toContain("<b>Lee</b>");

    const failed = { files: [], smaller: 0, missing: [], failed: true };
    expect(orderRequestEmail(order, failed).text).toContain(
      "The photos couldn't be attached."
    );
  });

  it("leaves out the note when there isn't one", () => {
    const email = orderRequestEmail({ ...order, note: "  " });

    expect(email.html).not.toContain("Note");
    expect(email.text).not.toContain("Note");
  });
});

describe("contact message email", () => {
  it("shows the sender, subject and message", () => {
    const email = contactMessageEmail(message);

    expect(email.subject).toBe("Message from Ben: Custom order");
    expect(email.replyTo).toBe("ben@example.com");
    expect(email.text).toContain("Subject: Custom order");
    expect(email.text).toContain("Can you make a <blue> one?\nThanks");
    expect(email.html).toContain("Can you make a &lt;blue&gt; one?<br>Thanks");
  });

  it("says how many photos are attached, if any", () => {
    expect(contactMessageEmail(message).text).not.toContain("attached");
    expect(contactMessageEmail(message, 1).text).toContain("1 photo attached.");
    expect(contactMessageEmail(message, 3).html).toContain("3 photos attached.");
  });

  it("handles a message without a subject", () => {
    const email = contactMessageEmail({ ...message, subject: "" });

    expect(email.subject).toBe("Message from Ben");
    expect(email.text).toContain("Subject: No subject");
  });
});

describe("notifyOwner", () => {
  const loadRecord = vi.fn();
  const loadPhotos = vi.fn();
  const sendEmail = vi.fn();
  const markEmailed = vi.fn();
  const deps = { loadRecord, loadPhotos, sendEmail, markEmailed };
  const noPhotos = { attachments: [], files: [], smaller: 0, missing: [] };
  const onePhoto = {
    ...noPhotos,
    files: [{ item: "Mug", filename: "Mug - photo 1.jpg" }],
    attachments: [{ filename: "Mug - photo 1.jpg", path: "https://link" }],
  };
  const orderFrom = (msAgo: number) => ({
    ...order,
    created_at: new Date(Date.now() - msAgo).toISOString(),
  });

  beforeEach(() => {
    loadRecord.mockReset();
    loadPhotos.mockReset().mockResolvedValue(noPhotos);
    sendEmail.mockReset().mockResolvedValue(undefined);
    markEmailed.mockReset().mockResolvedValue(undefined);
  });

  it("emails an order request once and marks it as emailed", async () => {
    loadRecord.mockResolvedValue(order);

    expect(await notifyOwner("order_requests", "req-1", deps)).toBe("sent");

    expect(loadRecord).toHaveBeenCalledWith("order_requests", "req-1");
    expect(sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({ subject: expect.stringContaining("order request") }),
      "order_requests/req-1",
      []
    );
    expect(markEmailed).toHaveBeenCalledWith("order_requests", "req-1");
  });

  it("puts an order's photos in the same email", async () => {
    loadRecord.mockResolvedValue(order);
    loadPhotos.mockResolvedValue(onePhoto);

    await notifyOwner("order_requests", "req-1", deps);

    expect(loadPhotos).toHaveBeenCalledWith(order);
    expect(sendEmail).toHaveBeenCalledTimes(1);
    const [email, , attachments] = sendEmail.mock.calls[0];
    expect(email.text).toContain("Total: $42.00");
    expect(email.text).toContain("Photo: Mug - photo 1.jpg");
    expect(attachments).toEqual(onePhoto.attachments);
  });

  it("waits and tries again when the photos can't be attached", async () => {
    loadRecord.mockResolvedValue(orderFrom(PHOTO_RETRY_MS - 60_000));
    loadPhotos.mockRejectedValue(new Error("Storage 500"));

    await expect(notifyOwner("order_requests", "req-1", deps)).rejects.toThrow(
      "Storage 500"
    );
    expect(sendEmail).not.toHaveBeenCalled();
    expect(markEmailed).not.toHaveBeenCalled();
  });

  it("emails the order without its photos rather than never", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    loadRecord.mockResolvedValue(orderFrom(PHOTO_RETRY_MS + 60_000));
    loadPhotos.mockResolvedValue(onePhoto);
    sendEmail.mockRejectedValueOnce(new Error("Resend 422"));

    expect(await notifyOwner("order_requests", "req-1", deps)).toBe("sent");
    const [email, , attachments] = sendEmail.mock.calls[1];
    expect(email.text).toContain("The photos couldn't be attached.");
    expect(attachments).toBeUndefined();
    expect(markEmailed).toHaveBeenCalledTimes(1);
  });

  it("uses the contact layout for contact messages", async () => {
    loadRecord.mockResolvedValue(message);

    expect(await notifyOwner("contact_messages", "msg-1", deps)).toBe("sent");

    expect(sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({ subject: "Message from Ben: Custom order" }),
      "contact_messages/msg-1"
    );
  });

  it("doesn't email a row that was already emailed", async () => {
    loadRecord.mockResolvedValue({ ...order, email_sent: true });

    expect(await notifyOwner("order_requests", "req-1", deps)).toBe("already_sent");
    expect(sendEmail).not.toHaveBeenCalled();
    expect(markEmailed).not.toHaveBeenCalled();
  });

  it("leaves the row unmarked when sending fails", async () => {
    loadRecord.mockResolvedValue(orderFrom(0));
    sendEmail.mockRejectedValue(new Error("Resend 500"));

    await expect(notifyOwner("order_requests", "req-1", deps)).rejects.toThrow(
      "Resend 500"
    );
    expect(markEmailed).not.toHaveBeenCalled();
  });

  it("ignores unknown tables and missing rows", async () => {
    expect(await notifyOwner("products", "1", deps)).toBe("unknown_table");
    expect(loadRecord).not.toHaveBeenCalled();

    loadRecord.mockResolvedValue(null);
    expect(await notifyOwner("contact_messages", "gone", deps)).toBe("not_found");
    expect(sendEmail).not.toHaveBeenCalled();
  });
});
