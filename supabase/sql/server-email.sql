-- Needs two Vault secrets:
--   notify_owner_url    = https://<project-ref>.supabase.co/functions/v1/notify-owner
--   notify_owner_secret = the same value as the function's NOTIFY_OWNER_SECRET

create extension if not exists pg_net with schema extensions;

create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 200),
  email text not null check (char_length(email) between 3 and 320),
  subject text not null default '' check (char_length(subject) <= 300),
  message text not null check (char_length(message) between 1 and 5000),
  email_sent boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.contact_messages enable row level security;

drop policy if exists "Anyone can send a contact message" on public.contact_messages;
create policy "Anyone can send a contact message"
  on public.contact_messages for insert
  to anon, authenticated
  with check (email_sent = false);

drop policy if exists "Signed-in users can read contact messages" on public.contact_messages;
create policy "Signed-in users can read contact messages"
  on public.contact_messages for select
  to authenticated
  using (true);

create or replace function public.notify_owner()
returns trigger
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
    raise warning 'notify_owner: Vault secrets are missing, % % was not emailed', tg_table_name, new.id;
    return new;
  end if;

  perform net.http_post(
    url := function_url,
    body := jsonb_build_object('table', tg_table_name, 'id', new.id),
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-notify-secret', notify_secret
    ),
    timeout_milliseconds := 10000
  );
  return new;
exception when others then
  raise warning 'notify_owner: % % was not emailed: %', tg_table_name, new.id, sqlerrm;
  return new;
end;
$$;

revoke execute on function public.notify_owner() from public, anon, authenticated;

drop trigger if exists contact_messages_notify_owner on public.contact_messages;
create trigger contact_messages_notify_owner
  after insert on public.contact_messages
  for each row execute function public.notify_owner();

drop trigger if exists order_requests_notify_owner on public.order_requests;
create trigger order_requests_notify_owner
  after insert on public.order_requests
  for each row execute function public.notify_owner();

do $$
declare
  fn regprocedure;
begin
  for fn in
    select oid::regprocedure from pg_proc
    where proname = 'mark_order_request_emailed'
      and pronamespace = 'public'::regnamespace
  loop
    execute format('drop function %s', fn);
  end loop;
end;
$$;
