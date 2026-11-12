export type Product = {
  id: string;
  name: string;
  description?: string;
  price: number;
  tags: string[];
  size?: string;
  image?: string;
  saleCount: number;
  stock: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type CartItem = {
  productId: string;
  name: string;
  price: number;
  size?: string;
  image?: string;
  quantity: number;
};

export type ProductInput = Omit<
  Product,
  "id" | "createdAt" | "updatedAt" | "image" | "size"
> & {
  size?: string | null;
  image?: string | null;
  imageFile?: Blob;
};

export type OrderCustomer = {
  name: string;
  email: string;
  phone: string;
  note: string;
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
