-- Catalogue: categories, products, packs and photos.
-- Visitors see only active, not archived products (the API filters this).

create type origin as enum ('imported', 'local');
create type channel as enum ('online', 'store', 'both');
create type availability as enum ('in-stock', 'low', 'out', 'coming-soon');

-- ---------------------------------------------------------------------------
create table categories (
  id         uuid primary key default gen_random_uuid(),
  slug       text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name       text not null check (char_length(name) between 2 and 60),
  image_path text,
  image_alt  text,
  sort_order integer not null default 0,
  is_sample  boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint category_image_has_alt check (image_path is null or coalesce(image_alt, '') <> '')
);

-- ---------------------------------------------------------------------------
create table products (
  id            uuid primary key default gen_random_uuid(),
  slug          text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name          text not null check (char_length(name) between 2 and 80),
  category_id   uuid not null references categories (id) on delete restrict,
  origin        origin not null,
  tags          text[] not null default '{}',
  channel       channel not null default 'both',
  description   text not null default '',
  origin_story  text,
  storage_tips  text,
  nutrition     text[] not null default '{}',
  season_months smallint[] not null default '{}'
                check (season_months <@ '{1,2,3,4,5,6,7,8,9,10,11,12}'::smallint[]),
  featured      boolean not null default false,
  active        boolean not null default true,
  archived_at   timestamptz,
  is_sample     boolean not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index products_category_idx on products (category_id);

-- ---------------------------------------------------------------------------
-- A pack is what the customer actually buys: "500 g", "1 piece (~1.2 kg)", "Box of 12".
create table product_packs (
  id               uuid primary key default gen_random_uuid(),
  product_id       uuid not null references products (id) on delete cascade,
  label            text not null check (char_length(label) between 1 and 40),
  weight_g         integer not null check (weight_g > 0),
  weight_is_approx boolean not null default false,
  price            integer check (price > 0),           -- whole LKR; null = coming soon
  compare_at_price integer,                             -- old price, shown crossed out
  track_stock      boolean not null default false,
  stock_qty        integer check (stock_qty >= 0),
  availability     availability not null default 'in-stock',
  sort_order       integer not null default 0,
  active           boolean not null default true,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint compare_at_above_price
    check (compare_at_price is null or (price is not null and compare_at_price > price)),
  constraint stock_qty_only_when_tracked
    check ((track_stock and stock_qty is not null) or (not track_stock and stock_qty is null)),
  constraint coming_soon_iff_no_price
    check ((price is null) = (availability = 'coming-soon'))
);

create index product_packs_product_idx on product_packs (product_id);

-- When stock is counted, availability is worked out from the count.
create or replace function derive_pack_availability()
returns trigger
language plpgsql
as $$
begin
  if new.price is null then
    new.availability := 'coming-soon';
  elsif new.track_stock then
    new.availability := case
      when new.stock_qty = 0 then 'out'
      when new.stock_qty <= low_stock_limit() then 'low'
      else 'in-stock'
    end::availability;
  end if;
  return new;
end;
$$;

create trigger product_packs_derive_availability
  before insert or update on product_packs
  for each row execute function derive_pack_availability();

-- ---------------------------------------------------------------------------
-- Photo files live in object storage (a disk folder locally, S3 on AWS);
-- `path` is the file's key, e.g. products/<product id>/<uuid>.webp
create table product_images (
  id         uuid primary key default gen_random_uuid(),
  product_id uuid not null references products (id) on delete cascade,
  path       text not null,
  alt        text not null check (char_length(alt) between 1 and 200),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index product_images_product_idx on product_images (product_id);

-- ---------------------------------------------------------------------------
create trigger categories_updated_at before update on categories
  for each row execute function set_updated_at();
create trigger products_updated_at before update on products
  for each row execute function set_updated_at();
create trigger product_packs_updated_at before update on product_packs
  for each row execute function set_updated_at();
