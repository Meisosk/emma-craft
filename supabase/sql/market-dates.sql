create table if not exists public.market_dates (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 200),
  market_date date not null,
  start_time time,
  end_time time,
  location text not null check (char_length(location) between 1 and 300),
  note text check (char_length(note) <= 500),
  link text check (char_length(link) <= 500 and link ~* '^https?://'),
  created_at timestamptz not null default now(),
  check (end_time > start_time)
);

create index if not exists market_dates_market_date_idx
  on public.market_dates (market_date);

alter table public.market_dates enable row level security;

drop policy if exists "Anyone can view market dates" on public.market_dates;
create policy "Anyone can view market dates"
  on public.market_dates for select
  to anon, authenticated
  using (true);

drop policy if exists "Signed-in users can add market dates" on public.market_dates;
create policy "Signed-in users can add market dates"
  on public.market_dates for insert
  to authenticated
  with check (true);

drop policy if exists "Signed-in users can change market dates" on public.market_dates;
create policy "Signed-in users can change market dates"
  on public.market_dates for update
  to authenticated
  using (true)
  with check (true);

drop policy if exists "Signed-in users can remove market dates" on public.market_dates;
create policy "Signed-in users can remove market dates"
  on public.market_dates for delete
  to authenticated
  using (true);
