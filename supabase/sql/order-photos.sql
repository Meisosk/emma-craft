-- Small copies of the photos customers add to an order, for the admin area.
-- Run this after server-email.sql, whose Vault secrets it also uses. Photos are
-- deleted 30 days after their order is delivered or canceled. A photo that was
-- emailed but couldn't be saved is listed without a path.

create extension if not exists pg_cron;

alter table public.order_requests
  add column if not exists closed_at timestamptz;

create or replace function public.set_order_closed_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status not in ('delivered', 'canceled') then
    new.closed_at := null;
  elsif old.status not in ('delivered', 'canceled') then
    new.closed_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists order_requests_closed_at on public.order_requests;
create trigger order_requests_closed_at
  before update of status on public.order_requests
  for each row execute function public.set_order_closed_at();

create table if not exists public.order_photos (
  id uuid primary key default gen_random_uuid(),
  order_id uuid references public.order_requests (id) on delete set null,
  product_id text not null,
  size text,
  unit int,
  path text unique,
  created_at timestamptz not null default now()
);

create index if not exists order_photos_order_id on public.order_photos (order_id);

alter table public.order_photos enable row level security;

revoke all on public.order_photos from anon, authenticated;
grant select on public.order_photos to authenticated;
grant select, insert, delete on public.order_photos to service_role;

drop policy if exists "Signed-in users can read order photos" on public.order_photos;
create policy "Signed-in users can read order photos"
  on public.order_photos for select
  to authenticated
  using (true);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('order-photos', 'order-photos', false, 409600, array['image/jpeg'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Signed-in users can view order photo files" on storage.objects;
create policy "Signed-in users can view order photo files"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'order-photos');

create or replace function public.expired_order_photos()
returns table (id uuid, path text)
language sql
stable
set search_path = ''
as $$
  select p.id, p.path
  from public.order_photos p
  left join public.order_requests o on o.id = p.order_id
  where o.id is null
     or o.closed_at < now() - interval '30 days'
  limit 100;
$$;

revoke execute on function public.expired_order_photos() from public, anon, authenticated;
grant execute on function public.expired_order_photos() to service_role;

-- The files can only be deleted through Supabase's storage service, so this
-- asks the notify-owner function to do it.
create or replace function public.clean_up_order_photos()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  function_url text;
  notify_secret text;
begin
  select decrypted_secret into function_url
    from vault.decrypted_secrets where name = 'notify_owner_url';
  select decrypted_secret into notify_secret
    from vault.decrypted_secrets where name = 'notify_owner_secret';

  if function_url is null or notify_secret is null then
    raise exception 'clean_up_order_photos: Vault secrets are missing';
  end if;

  perform net.http_post(
    url := function_url,
    body := jsonb_build_object('task', 'clean_up_order_photos'),
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-notify-secret', notify_secret
    ),
    timeout_milliseconds := 30000
  );
end;
$$;

revoke execute on function public.clean_up_order_photos() from public, anon, authenticated;

select cron.schedule(
  'clean-up-order-photos',
  '0 8 * * *',
  'select public.clean_up_order_photos()'
);
