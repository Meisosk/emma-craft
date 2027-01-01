-- Reviews the owner adds to a product. Reviews of hidden products stay hidden
-- too, because visitors can't read those products.
create table if not exists public.product_reviews (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  name text check (char_length(name) between 1 and 100),
  quote text not null check (char_length(quote) between 1 and 1000),
  image text,
  created_at timestamptz not null default now()
);

create index if not exists product_reviews_product_id_idx
  on public.product_reviews (product_id);

alter table public.product_reviews enable row level security;

revoke all on public.product_reviews from anon, authenticated;
grant select on public.product_reviews to anon, authenticated;
grant insert, delete on public.product_reviews to authenticated;

drop policy if exists "Anyone can view reviews of products they can see" on public.product_reviews;
create policy "Anyone can view reviews of products they can see"
  on public.product_reviews for select
  to anon, authenticated
  using (
    exists (
      select 1 from public.products p
      where p.id = product_reviews.product_id
    )
  );

drop policy if exists "Signed-in users can add reviews" on public.product_reviews;
create policy "Signed-in users can add reviews"
  on public.product_reviews for insert
  to authenticated
  with check (true);

drop policy if exists "Signed-in users can remove reviews" on public.product_reviews;
create policy "Signed-in users can remove reviews"
  on public.product_reviews for delete
  to authenticated
  using (true);
