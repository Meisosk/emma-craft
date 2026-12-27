-- The photo list for products with several photos, in the order they show.
-- products.image is still the main photo, and products with one photo leave
-- the list empty, so nothing already saved needs changing.

alter table public.products
  add column if not exists images text[] not null default '{}';
