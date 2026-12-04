create table if not exists public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  request_type text not null check (request_type in ('order_problem', 'new_product', 'product_issue', 'delivery_issue', 'payment', 'other')),
  status text not null default 'new' check (status in ('new', 'in_progress', 'resolved', 'closed')),
  full_name text not null,
  email text,
  whatsapp text,
  order_number text,
  subject text not null,
  message text not null,
  product_name text,
  brand text,
  product_description text,
  preferred_size text,
  admin_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint support_tickets_contact_check check (
    (email is not null and length(btrim(email)) > 0)
    or (whatsapp is not null and length(btrim(whatsapp)) > 0)
  )
);

create index if not exists support_tickets_created_at_idx on public.support_tickets (created_at desc);
create index if not exists support_tickets_status_idx on public.support_tickets (status);
create index if not exists support_tickets_request_type_idx on public.support_tickets (request_type);

alter table public.support_tickets enable row level security;

revoke all on table public.support_tickets from public, anon, authenticated;
grant select, update on table public.support_tickets to authenticated;

drop policy if exists support_tickets_admin_select on public.support_tickets;
create policy support_tickets_admin_select
  on public.support_tickets
  for select
  to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists support_tickets_admin_update on public.support_tickets;
create policy support_tickets_admin_update
  on public.support_tickets
  for update
  to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

create or replace function public.set_support_ticket_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.protect_support_ticket_columns()
returns trigger
language plpgsql
as $$
begin
  if auth.role() = 'service_role' then
    return new;
  end if;
  new.reference = old.reference;
  new.request_type = old.request_type;
  new.full_name = old.full_name;
  new.email = old.email;
  new.whatsapp = old.whatsapp;
  new.order_number = old.order_number;
  new.subject = old.subject;
  new.message = old.message;
  new.product_name = old.product_name;
  new.brand = old.brand;
  new.product_description = old.product_description;
  new.preferred_size = old.preferred_size;
  new.created_at = old.created_at;
  return new;
end;
$$;

drop trigger if exists support_tickets_set_updated_at on public.support_tickets;
create trigger support_tickets_set_updated_at
  before update on public.support_tickets
  for each row execute function public.set_support_ticket_updated_at();

drop trigger if exists support_tickets_protect_columns on public.support_tickets;
create trigger support_tickets_protect_columns
  before update on public.support_tickets
  for each row execute function public.protect_support_ticket_columns();
