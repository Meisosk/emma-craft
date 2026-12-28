-- A product's sizes, each with its own price, like
-- [{"size": "8 in", "price": 24}, {"size": "10 in", "price": 32}]. products.price
-- keeps the lowest one. Until a product is saved again this is empty, and its
-- old size and price are used.

alter table public.products
  add column if not exists sizes jsonb;
