import { describe, it, expect } from "vitest";
import {
  ADD_TO_CART_EVENT,
  EventRow,
  getProductStats,
  PRODUCT_CLICK_EVENT,
  visitorEventsOnly,
} from "../../lib/analytics";
import type { OrderRequest } from "../../types";

const event = (
  eventName: string,
  metadata: Record<string, unknown> | null,
  sessionId: string | null = "visitor"
): EventRow => ({
  event_name: eventName,
  path: "/products",
  metadata,
  session_id: sessionId,
  created_at: "2026-11-10T15:00:00Z",
});

const order = (
  items: { productId: string; name: string; quantity: number }[],
  status: OrderRequest["status"] = "to_fulfil"
): OrderRequest => ({
  id: "req",
  customerName: "Ann",
  customerEmail: "ann@example.com",
  items: items.map((item) => ({ ...item, price: 10, lineTotal: 10 })),
  total: 10,
  emailSent: true,
  status,
  createdAt: "2026-11-10T15:00:00Z",
});

const products = [
  { id: "1", name: "Candle" },
  { id: "2", name: "Mug" },
];

describe("visitorEventsOnly", () => {
  it("drops events from sessions with no page views, which only the signed-in owner has", () => {
    const visitorClick = event(PRODUCT_CLICK_EVENT, { productId: "1" }, "visitor");
    const ownerClick = event(PRODUCT_CLICK_EVENT, { productId: "1" }, "owner");
    const noSession = event(PRODUCT_CLICK_EVENT, { productId: "1" }, null);

    expect(
      visitorEventsOnly(
        [visitorClick, ownerClick, noSession],
        [{ session_id: "visitor" }, { session_id: null }]
      )
    ).toEqual([visitorClick]);
  });
});

describe("getProductStats", () => {
  it("counts clicks, cart additions and units requested per product", () => {
    const stats = getProductStats(
      [
        event(PRODUCT_CLICK_EVENT, { productId: "1", name: "Candle" }),
        event(PRODUCT_CLICK_EVENT, { productId: "1", name: "Candle" }),
        event(PRODUCT_CLICK_EVENT, { productId: "2", name: "Mug" }),
        event(ADD_TO_CART_EVENT, { productId: "1", name: "Candle", quantity: 3 }),
      ],
      [
        order([
          { productId: "1", name: "Candle", quantity: 3 },
          { productId: "2", name: "Mug", quantity: 1 },
        ]),
        order([{ productId: "1", name: "Candle", quantity: 1 }]),
      ],
      products
    );

    expect(stats).toEqual([
      {
        productId: "1",
        name: "Candle",
        deleted: false,
        clicks: 2,
        addedToCart: 1,
        unitsRequested: 4,
      },
      {
        productId: "2",
        name: "Mug",
        deleted: false,
        clicks: 1,
        addedToCart: 0,
        unitsRequested: 1,
      },
    ]);
  });

  it("leaves canceled requests out of units requested", () => {
    const stats = getProductStats(
      [],
      [
        order([{ productId: "1", name: "Candle", quantity: 2 }]),
        order([{ productId: "1", name: "Candle", quantity: 5 }], "canceled"),
      ],
      products
    );

    expect(stats.map((s) => s.unitsRequested)).toEqual([2]);
  });

  it("groups by product and shows the current name after a rename", () => {
    const stats = getProductStats(
      [
        event(PRODUCT_CLICK_EVENT, { productId: "1", name: "Old candle" }),
        event(PRODUCT_CLICK_EVENT, { productId: 1, label: "Candle v1 clicked" }),
      ],
      [],
      products
    );

    expect(stats).toEqual([
      {
        productId: "1",
        name: "Candle",
        deleted: false,
        clicks: 2,
        addedToCart: 0,
        unitsRequested: 0,
      },
    ]);
  });

  it("marks deleted products and keeps their last known name", () => {
    const stats = getProductStats(
      [event(PRODUCT_CLICK_EVENT, { productId: "9", label: "Vase clicked" })],
      [order([{ productId: "8", name: "Bowl", quantity: 1 }])],
      products
    );

    expect(stats.map(({ name, deleted }) => ({ name, deleted }))).toEqual([
      { name: "Vase", deleted: true },
      { name: "Bowl", deleted: true },
    ]);
  });

  it("ignores other events and events without a product", () => {
    const stats = getProductStats(
      [
        event("Clicked Get Started", { productId: "1" }),
        event(PRODUCT_CLICK_EVENT, null),
        event(ADD_TO_CART_EVENT, { name: "Candle" }),
      ],
      [],
      products
    );

    expect(stats).toEqual([]);
  });
});
