import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  ContactMessageRecord,
  OrderRequestRecord,
  contactMessageEmail,
  orderReceivedEmail,
  orderRequestEmail,
} from "../../../supabase/functions/notify-owner/emails.ts";
import { notifyOwner } from "../../../supabase/functions/notify-owner/notify.ts";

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
    expect(email.text).toContain("- 2 x Candle (8 in) @ $12.00 = $24.00");
    expect(email.text).toContain("- 1 x Mug @ $18.00 = $18.00");
    expect(email.text).toContain("Total: $42.00");
    expect(email.text).toContain("Blue please\nBy Friday");
    expect(email.html).toContain("Candle (8 in)");
    expect(email.html).toContain("$42.00");
    expect(email.html).toContain("Blue please<br>By Friday");
    expect(email.html).toContain("request req-1");
  });

  it("escapes what the customer typed", () => {
    const email = orderRequestEmail(order);

    expect(email.html).toContain("Ann &lt;b&gt;Lee&lt;/b&gt;");
    expect(email.html).not.toContain("<b>Lee</b>");
  });

  it("leaves out the note when there isn't one", () => {
    const email = orderRequestEmail({ ...order, note: "  " });

    expect(email.html).not.toContain("Note");
    expect(email.text).not.toContain("Note");
  });
});

describe("order received email", () => {
  it("goes to the customer with every item and the total", () => {
    const email = orderReceivedEmail({
      ...order,
      customer_email: " ann@example.com ",
    });

    expect(email.to).toBe("ann@example.com");
    expect(email.replyTo).toBeUndefined();
    expect(email.subject).toBe("Your Customized by Emma order request");
    expect(email.text).toContain("Hi Ann <b>Lee</b>,");
    expect(email.text).toContain("- 2 x Candle (8 in) @ $12.00 = $24.00");
    expect(email.text).toContain("Total: $42.00");
    expect(email.html).toContain("Candle (8 in)");
    expect(email.html).toContain("$42.00");
  });

  it("escapes the customer's name and leaves out their note", () => {
    const email = orderReceivedEmail(order);

    expect(email.html).toContain("Hi Ann &lt;b&gt;Lee&lt;/b&gt;,");
    expect(email.html).not.toContain("<b>Lee</b>");
    expect(email.html).not.toContain("Blue please");
    expect(email.text).not.toContain("Blue please");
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

  it("handles a message without a subject", () => {
    const email = contactMessageEmail({ ...message, subject: "" });

    expect(email.subject).toBe("Message from Ben");
    expect(email.text).toContain("Subject: No subject");
  });
});

describe("notifyOwner", () => {
  const loadRecord = vi.fn();
  const sendEmail = vi.fn();
  const markEmailed = vi.fn();
  const deps = { loadRecord, sendEmail, markEmailed };

  beforeEach(() => {
    loadRecord.mockReset();
    sendEmail.mockReset().mockResolvedValue(undefined);
    markEmailed.mockReset().mockResolvedValue(undefined);
  });

  it("emails an order request once and marks it as emailed", async () => {
    loadRecord.mockResolvedValue(order);

    expect(await notifyOwner("order_requests", "req-1", deps)).toBe("sent");

    expect(loadRecord).toHaveBeenCalledWith("order_requests", "req-1");
    expect(sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({ subject: expect.stringContaining("order request") }),
      "order_requests/req-1"
    );
    expect(markEmailed).toHaveBeenCalledWith("order_requests", "req-1");
  });

  it("also tells the customer their order request arrived", async () => {
    loadRecord.mockResolvedValue(order);

    expect(await notifyOwner("order_requests", "req-1", deps)).toBe("sent");

    expect(sendEmail).toHaveBeenCalledTimes(2);
    expect(sendEmail).toHaveBeenLastCalledWith(
      expect.objectContaining({
        to: "ann@example.com",
        subject: "Your Customized by Emma order request",
      }),
      "order_requests/req-1/reply"
    );
  });

  it("still counts the order as emailed when the customer's copy fails", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    loadRecord.mockResolvedValue(order);
    sendEmail
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error("Resend 403"));

    expect(await notifyOwner("order_requests", "req-1", deps)).toBe(
      "sent_without_reply"
    );

    expect(markEmailed).toHaveBeenCalledWith("order_requests", "req-1");
    expect(logged).toHaveBeenCalled();
    logged.mockRestore();
  });

  it("uses the contact layout for contact messages", async () => {
    loadRecord.mockResolvedValue(message);

    expect(await notifyOwner("contact_messages", "msg-1", deps)).toBe("sent");

    expect(sendEmail).toHaveBeenCalledTimes(1);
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
    loadRecord.mockResolvedValue(order);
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
