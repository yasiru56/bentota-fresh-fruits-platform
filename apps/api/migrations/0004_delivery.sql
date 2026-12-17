-- Delivery areas and time slots. Visitors see only active areas and slots.

create table delivery_zones (
  id         uuid primary key default gen_random_uuid(),
  name       text not null unique check (char_length(name) between 2 and 60),
  fee        integer not null check (fee >= 0),           -- whole LKR
  min_order  integer not null default 0 check (min_order >= 0),
  free_over  integer check (free_over > 0),               -- free delivery at/above this subtotal
  days       smallint[] not null                          -- 0 = Sunday
             check (cardinality(days) > 0 and days <@ '{0,1,2,3,4,5,6}'::smallint[]),
  sort_order integer not null default 0,
  active     boolean not null default true,
  is_sample  boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table delivery_slots (
  id           uuid primary key default gen_random_uuid(),
  zone_id      uuid not null references delivery_zones (id) on delete cascade,
  label        text not null,                             -- "9:00 – 12:00"
  start_time   time not null,
  end_time     time not null,
  cutoff_hours integer not null default 2 check (cutoff_hours >= 0),
  sort_order   integer not null default 0,
  active       boolean not null default true,
  constraint slot_ends_after_start check (end_time > start_time)
);

create index delivery_slots_zone_idx on delivery_slots (zone_id);

create trigger delivery_zones_updated_at before update on delivery_zones
  for each row execute function set_updated_at();
