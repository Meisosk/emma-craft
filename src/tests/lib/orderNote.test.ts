import { expect, it, vi } from "vitest";
import { orderRequestEmail } from "../../../supabase/functions/notify-owner/emails";
import { itemKey } from "../../lib/cart";
import { EMPTY_DRAFT, orderNote } from "../../lib/orderRequests";
import type { CartItem } from "../../types";

vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({}) }));

it("writes notes the order email can put under each item", () => {
  const item: CartItem = {
    productId: "1",
    name: "Candle",
    size: "8 in",
    price: 12,
    quantity: 2,
  };
  const note = orderNote([item], {
    ...EMPTY_DRAFT,
    customer: { ...EMPTY_DRAFT.customer, note: "By Friday\n\nThanks" },
    requests: {
      [itemKey(item)]: [
        { text: "For Ann\n\n \nwith love", photos: [] },
        { text: "For Ben", photos: [] },
      ],
    },
  });
  const { text } = orderRequestEmail({
    id: "req-1",
    customer_name: "Ann",
    customer_email: "ann@example.com",
    customer_phone: null,
    note,
    items: [
      {
        product_id: "1",
        name: "Candle",
        size: "8 in",
        price: 12,
        quantity: 2,
        line_total: 24,
      },
    ],
    total: 24,
    email_sent: false,
    created_at: "2026-11-17T12:00:00Z",
  });

  expect(text).toContain("#1 For Ann\nwith love\n#2 For Ben\n\nTotal: $24.00");
  expect(text).toContain("Note from Ann:\nBy Friday\n\nThanks");
});
