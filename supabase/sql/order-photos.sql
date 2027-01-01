-- The photos customers add to an order, and the order's email. Run this after
-- server-email.sql, whose Vault secrets it also uses. It's safe to run again.
-- Originals are only kept until they've been emailed. Small copies stay for the
-- admin area until 30 days after their order is delivered or canceled.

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

alter table public.order_photos
  add column if not exists original_path text unique;

create index if not exists order_photos_order_id on public.order_photos (order_id);

alter table public.order_photos enable row level security;

revoke all on public.order_photos from anon, authenticated;
grant select on public.order_photos to authenticated;
grant select, insert, update, delete on public.order_photos to service_role;

drop policy if exists "Signed-in users can read order photos" on public.order_photos;
create policy "Signed-in users can read order photos"
  on public.order_photos for select
  to authenticated
  using (true);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('order-photos', 'order-photos', false, 409600, array['image/jpeg']),
  ('order-originals', 'order-originals', false, 10485760,
    array['image/jpeg', 'image/png', 'image/webp'])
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
  where p.original_path is null
    and (o.id is null or o.closed_at < now() - interval '30 days')
  limit 100;
$$;

revoke execute on function public.expired_order_photos() from public, anon, authenticated;
grant execute on function public.expired_order_photos() to service_role;

-- Upload links work for 2 hours, so originals stay a little longer than that.
create or replace function public.expired_order_originals()
returns table (id uuid, path text)
language sql
stable
set search_path = ''
as $$
  select p.id, p.original_path
  from public.order_photos p
  left join public.order_requests o on o.id = p.order_id
  where p.original_path is not null
    and p.created_at < now() - interval '3 hours'
    and (
      o.id is null
      or o.email_sent
      or p.created_at < now() - interval '2 days'
    )
  limit 100;
$$;

revoke execute on function public.expired_order_originals() from public, anon, authenticated;
grant execute on function public.expired_order_originals() to service_role;

create or replace function public.call_notify_owner(body jsonb)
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
    raise exception 'call_notify_owner: Vault secrets are missing';
  end if;

  perform net.http_post(
    url := function_url,
    body := body,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-notify-secret', notify_secret
    ),
    timeout_milliseconds := 30000
  );
end;
$$;

revoke execute on function public.call_notify_owner(jsonb) from public, anon, authenticated;

-- The files can only be deleted through Supabase's storage service, so this
-- asks the notify-owner function to do it.
create or replace function public.clean_up_order_photos()
returns void
language sql
security definer
set search_path = ''
as $$
  select public.call_notify_owner('{"task": "clean_up_order_photos"}');
$$;

revoke execute on function public.clean_up_order_photos() from public, anon, authenticated;

-- The browser has an order emailed once its photos are uploaded. This sends the
-- ones it didn't, such as when the page was closed or the email failed.
create or replace function public.email_waiting_orders()
returns void
language sql
security definer
set search_path = ''
as $$
  select public.call_notify_owner(
    jsonb_build_object('table', 'order_requests', 'id', waiting.id)
  )
  from (
    select id
    from public.order_requests
    where not email_sent
      and created_at < now() - interval '15 minutes'
      and created_at > now() - interval '1 day'
    order by created_at
    limit 20
  ) waiting;
$$;

revoke execute on function public.email_waiting_orders() from public, anon, authenticated;

drop trigger if exists order_requests_notify_owner on public.order_requests;

select cron.schedule(
  'email-waiting-orders',
  '*/5 * * * *',
  'select public.email_waiting_orders()'
);

select cron.schedule(
  'clean-up-order-photos',
  '0 * * * *',
  'select public.clean_up_order_photos()'
);
