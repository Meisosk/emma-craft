import { OrderRequest } from "../types";

type PageViewRow = {
  path: string;
  referrer: string | null;
  session_id: string | null;
  created_at: string;
};

export type EventRow = {
  event_name: string;
  path: string;
  metadata: Record<string, unknown> | null;
  session_id: string | null;
  created_at: string;
};

export const PRODUCT_CLICK_EVENT = "Total product clicks";
export const ADD_TO_CART_EVENT = "Added to cart";
export const ORDER_REQUEST_STARTED_EVENT = "Order request started";
export const CONTACT_MESSAGE_SENT_EVENT = "Contact message sent";
export const TAG_FILTER_EVENT = "Filtered by tag";

export type ProductStat = {
  productId: string;
  name: string;
  deleted: boolean;
  clicks: number;
  addedToCart: number;
  unitsRequested: number;
};

export function groupViewsByDay(views: PageViewRow[]) {
  const counts: Record<string, number> = {};

  for (const view of views) {
    const day = new Date(view.created_at).toISOString().slice(0, 10);
    counts[day] = (counts[day] ?? 0) + 1;
  }

  return Object.entries(counts)
    .map(([date, views]) => ({ date, views }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

export function visitorEventsOnly(
  events: EventRow[],
  views: { session_id: string | null }[]
) {
  const visitorSessions = new Set(views.map((v) => v.session_id));
  return events.filter(
    (e) => e.session_id != null && visitorSessions.has(e.session_id)
  );
}

function eventProductName(metadata: Record<string, unknown>) {
  if (typeof metadata.name === "string") return metadata.name;
  if (typeof metadata.label === "string")
    return metadata.label.replace(/ clicked$/, "");
  return undefined;
}

export function getProductStats(
  events: EventRow[],
  orders: OrderRequest[],
  products: { id: string; name: string }[]
): ProductStat[] {
  const currentNames = new Map(products.map((p) => [String(p.id), p.name]));
  const stats = new Map<string, ProductStat>();

  const statFor = (productId: string, lastKnownName?: string) => {
    let stat = stats.get(productId);
    if (!stat) {
      stat = {
        productId,
        name:
          currentNames.get(productId) ?? lastKnownName ?? "Unknown product",
        deleted: !currentNames.has(productId),
        clicks: 0,
        addedToCart: 0,
        unitsRequested: 0,
      };
      stats.set(productId, stat);
    }
    return stat;
  };

  for (const event of events) {
    const metadata = event.metadata ?? {};
    if (metadata.productId == null) continue;
    const productId = String(metadata.productId);
    if (event.event_name === PRODUCT_CLICK_EVENT) {
      statFor(productId, eventProductName(metadata)).clicks += 1;
    } else if (event.event_name === ADD_TO_CART_EVENT) {
      statFor(productId, eventProductName(metadata)).addedToCart += 1;
    }
  }

  for (const order of orders) {
    if (order.status === "canceled") continue;
    for (const item of order.items) {
      statFor(item.productId, item.name).unitsRequested += item.quantity;
    }
  }

  return [...stats.values()].sort(
    (a, b) =>
      b.clicks - a.clicks ||
      b.addedToCart - a.addedToCart ||
      b.unitsRequested - a.unitsRequested ||
      a.name.localeCompare(b.name)
  );
}
