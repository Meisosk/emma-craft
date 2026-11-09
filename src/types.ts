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
