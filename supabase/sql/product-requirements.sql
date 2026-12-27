-- What customers must add to order a product: photos, a description of how
-- they want it customized, or both. Existing products start with both off.

alter table public.products
  add column if not exists requires_photos boolean not null default false,
  add column if not exists requires_description boolean not null default false;
