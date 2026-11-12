import emailjs from "@emailjs/browser";
import {
  CartItem,
  OrderCustomer,
  OrderRequest,
  OrderRequestItem,
  OrderStatus,
  SubmittedOrderRequest,
} from "../types";
import { supabase } from "./supabase";

const SERVICE_ID = import.meta.env.VITE_EMAILJS_SERVICE_ID;
const ORDER_TEMPLATE_ID = import.meta.env.VITE_EMAILJS_ORDER_TEMPLATE_ID;
const PUBLIC_KEY = import.meta.env.VITE_EMAILJS_PUBLIC_KEY;

export const NO_AVAILABLE_ITEMS = "no_available_items";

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

const money = (value: number) => `$${value.toFixed(2)}`;

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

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

export function formatOrderItemsHtml(items: OrderRequestItem[], total: number) {
  const rows = items
    .map(
      (item) =>
        `<tr><td>${escapeHtml(item.name)}${
          item.size ? ` (${escapeHtml(item.size)})` : ""
        }</td><td align="right">${item.quantity}</td><td align="right">${money(
          item.price
        )}</td><td align="right">${money(item.lineTotal)}</td></tr>`
    )
    .join("");
  return `<table cellpadding="6" style="border-collapse:collapse"><tr><th align="left">Item</th><th align="right">Qty</th><th align="right">Price</th><th align="right">Total</th></tr>${rows}<tr><td colspan="3" align="right"><strong>Total</strong></td><td align="right"><strong>${money(
    total
  )}</strong></td></tr></table>`;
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

export async function sendOrderRequestEmail(
  customer: OrderCustomer,
  order: SubmittedOrderRequest
) {
  await emailjs.send(
    SERVICE_ID,
    ORDER_TEMPLATE_ID,
    {
      from_name: customer.name.trim(),
      from_email: customer.email.trim(),
      phone: customer.phone.trim() || "Not given",
      note: customer.note.trim() || "None",
      items_html: formatOrderItemsHtml(order.items, order.total),
      total: money(order.total),
      request_id: order.id,
    },
    PUBLIC_KEY
  );
}

export async function sendOrderRequest(
  customer: OrderCustomer,
  items: CartItem[]
) {
  const order = await submitOrderRequest(customer, items);
  try {
    await sendOrderRequestEmail(customer, order);
    const { error } = await supabase.rpc("mark_order_request_emailed", {
      p_id: order.id,
    });
    if (error) throw error;
  } catch (err) {
    console.error("Order request saved but the email step failed:", err);
  }
  return order;
}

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
