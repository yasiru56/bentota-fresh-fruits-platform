-- Orders and messages. Only the API writes them; visitors can read their own
-- order only with its secret access token.

create type order_status as enum (
  'placed', 'confirmed', 'packed', 'out-for-delivery',
  'ready-for-pickup', 'delivered', 'picked-up', 'cancelled'
);
create type fulfilment_method as enum ('delivery', 'pickup');
create type payment_method as enum ('cod', 'pay-at-pickup', 'bank-transfer');
create type payment_status as enum ('pending', 'paid');

create table orders (
  id                   uuid primary key default gen_random_uuid(),
  order_no             text not null unique,
  -- Secret for the confirmation link: 64 hex characters.
  access_token         text not null unique
                       default replace(gen_random_uuid()::text, '-', '')
                            || replace(gen_random_uuid()::text, '-', ''),
  idempotency_key      text not null unique,
  status               order_status not null default 'placed',

  customer_name        text not null check (char_length(customer_name) between 2 and 80),
  customer_phone       text not null check (customer_phone ~ '^\+947[0-9]{8}$'),
  customer_email       text,

  fulfilment_method    fulfilment_method not null,
  fulfilment_date      date not null,
  zone_id              uuid references delivery_zones (id),
  zone_name            text,
  address              text,
  landmark             text,
  slot_id              uuid references delivery_slots (id),
  slot_label           text,
  pickup_time          time,

  gift_recipient_name  text,
  gift_recipient_phone text,
  gift_message         text check (char_length(gift_message) <= 200),

  subtotal             integer not null check (subtotal >= 0),
  discount             integer not null default 0 check (discount >= 0),
  promo_code           text,
  delivery_fee         integer not null default 0 check (delivery_fee >= 0),
  total                integer not null,

  payment_method       payment_method not null,
  payment_status       payment_status not null default 'pending',

  notes                text check (char_length(notes) <= 500),
  is_sample            boolean not null default false,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),

  constraint total_adds_up check (total = subtotal - discount + delivery_fee),
  constraint discount_not_above_subtotal check (discount <= subtotal),
  constraint delivery_has_fields check (
    fulfilment_method <> 'delivery'
    or (zone_id is not null and address is not null and slot_id is not null)
  ),
  constraint pickup_has_time check (fulfilment_method <> 'pickup' or pickup_time is not null)
);

create index orders_status_idx on orders (status, created_at desc);
create index orders_phone_idx on orders (customer_phone);
create index orders_fulfilment_date_idx on orders (fulfilment_date);

create table order_items (
  id         uuid primary key default gen_random_uuid(),
  order_id   uuid not null references orders (id) on delete cascade,
  kind       text not null check (kind in ('product', 'basket')),
  ref_id     uuid not null,
  pack_id    uuid,
  name       text not null,           -- snapshot at order time
  pack_label text not null,
  unit_price integer not null check (unit_price >= 0),
  quantity   integer not null check (quantity > 0),
  line_total integer not null,
  constraint line_total_adds_up check (line_total = unit_price * quantity)
);

create index order_items_order_idx on order_items (order_id);

create table order_status_history (
  id       uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders (id) on delete cascade,
  status   order_status not null,
  at       timestamptz not null default now(),
  by_user  uuid references users (id) on delete set null,
  note     text check (char_length(note) <= 300)
);

create index order_status_history_order_idx on order_status_history (order_id, at);

create trigger orders_updated_at before update on orders
  for each row execute function set_updated_at();

-- ---------------------------------------------------------------------------
-- Messages from the contact, gift-basket and wholesale forms.
-- ---------------------------------------------------------------------------
create type message_topic as enum ('general', 'order', 'wholesale', 'gift-basket', 'feedback');
create type message_status as enum ('new', 'read', 'archived');

create table messages (
  id             uuid primary key default gen_random_uuid(),
  ref_no         text not null unique,
  topic          message_topic not null,
  name           text not null check (char_length(name) between 2 and 80),
  phone          text,
  email          text,
  body           text not null check (char_length(body) between 10 and 1000),
  basket_request jsonb,
  quote          jsonb,
  status         message_status not null default 'new',
  is_sample      boolean not null default false,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint phone_or_email check (phone is not null or email is not null)
);

create index messages_status_idx on messages (status, created_at desc);
create index messages_phone_idx on messages (phone, created_at);
create index messages_email_idx on messages (email, created_at);

create trigger messages_updated_at before update on messages
  for each row execute function set_updated_at();
