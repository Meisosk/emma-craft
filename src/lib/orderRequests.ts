import {
  CartItem,
  ItemRequest,
  OrderCustomer,
  OrderDraft,
  OrderRequest,
  OrderRequestItem,
  OrderStatus,
  SubmittedOrderRequest,
} from "../types";
import { itemKey, itemLabel } from "./cart";
import { uploadOrderPhotos } from "./orderPhotos";
import { supabase } from "./supabase";

export const NO_AVAILABLE_ITEMS = "no_available_items";
export const MAX_NOTE_LENGTH = 2000;
export const EMPTY_REQUEST: ItemRequest = { text: "", photos: [] };
export const EMPTY_DRAFT: OrderDraft = {
  customer: { name: "", email: "", phone: "", note: "" },
  requests: {},
  allSame: {},
};

export type StatusColor = "secondary" | "warning" | "info" | "success" | "default";

export const ORDER_STATUSES: {
  value: OrderStatus;
  label: string;
  color: StatusColor;
}[] = [
  { value: "to_fulfil", label: "Needs to be fulfilled", color: "secondary" },
  { value: "in_progress", label: "In progress", color: "warning" },
  { value: "ready", label: "Ready for pickup", color: "info" },
  { value: "delivered", label: "Delivered", color: "success" },
  { value: "canceled", label: "Canceled", color: "default" },
];

export const statusOption = (status: OrderStatus) =>
  ORDER_STATUSES.find((option) => option.value === status) ?? ORDER_STATUSES[0];

interface OrderItemRow {
  product_id: string;
  name: string;
  size: string | null;
  price: number;
  quantity: number;
  line_total: number;
}

interface SubmitResult {
  id: string;
  items: OrderItemRow[];
  total: number;
  created_at: string;
}

interface OrderRequestRow {
  id: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string | null;
  note: string | null;
  items: OrderItemRow[];
  total: number;
  email_sent: boolean;
  status: OrderStatus;
  created_at: string;
}

function mapItem(row: OrderItemRow): OrderRequestItem {
  return {
    productId: String(row.product_id),
    name: row.name,
    size: row.size ?? undefined,
    price: Number(row.price),
    quantity: row.quantity,
    lineTotal: Number(row.line_total),
  };
}

export async function submitOrderRequest(
  customer: OrderCustomer,
  items: CartItem[]
): Promise<SubmittedOrderRequest> {
  const { data, error } = await supabase.rpc("submit_order_request", {
    p_name: customer.name,
    p_email: customer.email,
    p_phone: customer.phone,
    p_note: customer.note,
    p_items: items.map((item) => ({
      product_id: item.productId,
      size: item.size ?? null,
      quantity: item.quantity,
    })),
  });
  if (error) throw error;
  const result = data as SubmitResult;
  return {
    id: result.id,
    items: result.items.map(mapItem),
    total: Number(result.total),
    createdAt: result.created_at,
  };
}

export function requestProblem(item: CartItem, request = EMPTY_REQUEST) {
  const photos = !!item.requiresPhotos && request.photos.length === 0;
  const text = !!item.requiresDescription && !request.text.trim();
  if (!photos && !text) return null;
  const message = [
    photos && "Please add at least one photo.",
    text && "Please describe how you'd like this customized.",
  ]
    .filter(Boolean)
    .join(" ");
  return { photos, text, message };
}

// Each one of an item has its own request, unless they're all the same.
export function unitRequests(
  item: Pick<CartItem, "productId" | "size" | "quantity">,
  draft: OrderDraft
) {
  const key = itemKey(item);
  return Array.from(
    { length: draft.allSame[key] ? 1 : item.quantity },
    (_, i) => draft.requests[key]?.[i] ?? EMPTY_REQUEST
  );
}

export const unitName = (name: string, index: number, count: number) =>
  count > 1 ? `${name} #${index + 1}` : name;

export const photoCount = (count: number) =>
  `${count} ${count === 1 ? "photo" : "photos"}`;

// What was asked for on each item goes at the top of the order's note. The email
// shows it under the item, so a blank line only comes before the customer's note.
export function orderNote(items: CartItem[], draft: OrderDraft) {
  const lines = items.flatMap((item) =>
    unitRequests(item, draft).flatMap(({ text, photos }, i, units) => {
      const parts = [
        text.trim().replace(/\n\s*\n/g, "\n"),
        photos.length > 0 && `(${photoCount(photos.length)})`,
      ].filter(Boolean);
      const name = unitName(itemLabel(item), i, units.length);
      return parts.length > 0 ? [`${name}: ${parts.join(" ")}`] : [];
    })
  );
  return [lines.join("\n"), draft.customer.note.trim()]
    .filter(Boolean)
    .join("\n\n");
}

// The order is emailed once its photos are uploaded, so they're all in one email.
// Returns the names of the items whose photos couldn't be sent.
export async function sendOrderEmail(
  order: SubmittedOrderRequest,
  draft: OrderDraft
) {
  const photos = order.items.flatMap((item) =>
    unitRequests(item, draft).flatMap((request, i, units) =>
      request.photos.map(({ file }) => ({
        file,
        name: unitName(itemLabel(item), i, units.length),
        target: {
          orderId: order.id,
          productId: item.productId,
          size: item.size,
          unit: units.length > 1 ? i + 1 : undefined,
        },
      }))
    )
  );
  const failed =
    photos.length > 0 ? await uploadOrderPhotos(order.id, photos) : [];
  const { error } = await supabase.functions.invoke("notify-owner", {
    body: { order_id: order.id },
  });
  // The database tries again, so the order still reaches the owner.
  if (error) console.error("Failed to email the order:", error);
  return [...new Set(failed.map(({ name }) => name))];
}

// An order whose email hasn't gone out after this long has a problem.
const EMAIL_WAIT_MS = 20 * 60 * 1000;

export const emailFailed = (request: OrderRequest) =>
  !request.emailSent &&
  Date.now() - new Date(request.createdAt).getTime() > EMAIL_WAIT_MS;

export async function getOrderRequests(): Promise<OrderRequest[]> {
  const { data, error } = await supabase
    .from("order_requests")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data as OrderRequestRow[]).map((row) => ({
    id: row.id,
    customerName: row.customer_name,
    customerEmail: row.customer_email,
    customerPhone: row.customer_phone ?? undefined,
    note: row.note ?? undefined,
    items: row.items.map(mapItem),
    total: Number(row.total),
    emailSent: row.email_sent,
    status: row.status,
    createdAt: row.created_at,
  }));
}

export async function updateOrderRequestStatus(id: string, status: OrderStatus) {
  const { error } = await supabase
    .from("order_requests")
    .update({ status })
    .eq("id", id)
    .select("id")
    .single();
  if (error) throw error;
}
