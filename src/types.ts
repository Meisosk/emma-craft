import type { PhotoAttachment } from "sosk-ui-lib";

export type PhotoList<T = string> = {
  items: T[];
  mainProductImgIdx: number;
};

export type ProductSize = {
  size: string;
  price: number;
};

export type Product = {
  id: string;
  name: string;
  description?: string;
  tags: string[];
  sizes: ProductSize[];
  photos: PhotoList;
  saleCount: number;
  stock: number;
  isActive: boolean;
  requiresPhotos?: boolean;
  requiresDescription?: boolean;
  createdAt: string;
  updatedAt: string;
};

export type CartItem = {
  productId: string;
  name: string;
  price: number;
  size?: string;
  image?: string;
  requiresPhotos?: boolean;
  requiresDescription?: boolean;
  quantity: number;
};

export type ProductInput = Omit<
  Product,
  "id" | "createdAt" | "updatedAt" | "photos"
> & {
  photos?: PhotoList<string | Blob>;
};

export type ItemRequest = {
  text: string;
  photos: PhotoAttachment[];
};

export type OrderCustomer = {
  name: string;
  email: string;
  phone: string;
  note: string;
};

export type OrderDraft = {
  customer: OrderCustomer;
  requests: Record<string, ItemRequest[]>;
  allSame: Record<string, boolean>;
};

export type OrderRequestItem = {
  productId: string;
  name: string;
  size?: string;
  price: number;
  quantity: number;
  lineTotal: number;
};

export type SubmittedOrderRequest = {
  id: string;
  items: OrderRequestItem[];
  total: number;
  createdAt: string;
};

export type OrderPhotoTarget = {
  orderId: string;
  productId: string;
  size?: string;
  unit?: number;
};

export type OrderPhoto = OrderPhotoTarget & {
  id: string;
  url?: string;
};

export type OrderStatus =
  | "to_fulfil"
  | "in_progress"
  | "ready"
  | "delivered"
  | "canceled";

export type OrderRequest = {
  id: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  note?: string;
  items: OrderRequestItem[];
  total: number;
  emailSent: boolean;
  status: OrderStatus;
  createdAt: string;
};
