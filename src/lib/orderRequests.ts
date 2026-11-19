import {
  CartItem,
  OrderCustomer,
  OrderRequest,
  OrderRequestItem,
  OrderStatus,
  SubmittedOrderRequest,
} from "../types";
import { supabase } from "./supabase";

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
