-- Store settings and policy pages. Public read; only Admins write (checked by the API).

-- ---------------------------------------------------------------------------
-- Settings: one JSON document per key.
-- ---------------------------------------------------------------------------
create table settings (
  key        text primary key check (key in ('store', 'hours', 'payment', 'orders')),
  value      jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references users (id) on delete set null
);

create trigger settings_updated_at before update on settings
  for each row execute function set_updated_at();

-- Defaults until the owner fills them in (Admin → Settings).
insert into settings (key, value) values
  ('store', jsonb_build_object(
    'name', 'Benthota Fresh Fruits',
    'tagline', 'Fresh local and imported fruit, delivered in and around Bentota, Sri Lanka.',
    'phones', jsonb_build_array(),
    'whatsapp', '',
    'email', '',
    'address', '',
    'mapUrl', '',
    'facebook', '',
    'instagram', '',
    'tiktok', ''
  )),
  ('hours', jsonb_build_object(
    'weekly', jsonb_build_array(
      jsonb_build_object('day', 0, 'open', '08:00', 'close', '20:00', 'closed', false),
      jsonb_build_object('day', 1, 'open', '08:00', 'close', '20:00', 'closed', false),
      jsonb_build_object('day', 2, 'open', '08:00', 'close', '20:00', 'closed', false),
      jsonb_build_object('day', 3, 'open', '08:00', 'close', '20:00', 'closed', false),
      jsonb_build_object('day', 4, 'open', '08:00', 'close', '20:00', 'closed', false),
      jsonb_build_object('day', 5, 'open', '08:00', 'close', '20:00', 'closed', false),
      jsonb_build_object('day', 6, 'open', '08:00', 'close', '20:00', 'closed', false)
    ),
    'closedDates', jsonb_build_array()
  )),
  ('payment', jsonb_build_object(
    'cod', true,
    'payAtPickup', true,
    'bankTransfer', false,
    'bankDetails', ''
  )),
  ('orders', jsonb_build_object(
    'lowStockLimit', 5,
    'maxQtyPerLine', 10,
    'bookingDaysAhead', 7,
    'pickupEnabled', true,
    'pickupLeadMinutes', 120,
    'orderEmail', ''
  ));

-- The low-stock limit comes from settings (used by the pack availability rule).
create or replace function low_stock_limit()
returns integer
language sql
stable
as $$
  select coalesce(
    (select (s.value ->> 'lowStockLimit')::integer from settings s where s.key = 'orders'),
    5
  );
$$;

-- ---------------------------------------------------------------------------
-- Policy pages (Markdown).
-- ---------------------------------------------------------------------------
create table policies (
  slug        text primary key check (slug in ('privacy', 'terms', 'delivery', 'returns')),
  title       text not null check (char_length(title) between 2 and 80),
  body        text not null default '',
  is_template boolean not null default true,
  updated_at  timestamptz not null default now(),
  updated_by  uuid references users (id) on delete set null
);

create trigger policies_updated_at before update on policies
  for each row execute function set_updated_at();

insert into policies (slug, title, body) values
  ('privacy', 'Privacy policy',
   E'TEMPLATE — the owner must review this page before launch.\n\n## What we collect\n\nYour name, phone number, delivery address and (if you give it) email, so we can deliver your order.\n\n## How we use it\n\nOnly to prepare, deliver and confirm your order and to answer your messages. We do not sell your details.\n\n## Contact\n\nAsk us to see or delete your details at any time.'),
  ('terms', 'Terms of sale',
   E'TEMPLATE — the owner must review this page before launch.\n\n## Prices\n\nPrices are in Sri Lankan rupees and are for fixed packs. The price you see is the price you pay.\n\n## Orders\n\nWe confirm every order by WhatsApp or phone before packing.'),
  ('delivery', 'Delivery information',
   E'TEMPLATE — the owner must review this page before launch.\n\n## Areas and fees\n\nDelivery areas, fees and minimum orders are shown at checkout.\n\n## Times\n\nChoose a delivery date and time slot at checkout.'),
  ('returns', 'Returns & freshness promise',
   E'TEMPLATE — the owner must review this page before launch.\n\n## Our promise\n\nIf any fruit is not fresh when it arrives, tell us within 24 hours with a photo and we will replace it or refund you.');
