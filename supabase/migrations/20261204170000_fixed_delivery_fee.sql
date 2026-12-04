insert into public.delivery_zones (id, name, fee_eur, active)
values (
  '00000000-0000-4000-8000-000000000003'::uuid,
  'Sharm El Sheikh',
  3.00,
  true
)
on conflict (id) do update
set name = excluded.name,
    fee_eur = excluded.fee_eur,
    active = excluded.active;
