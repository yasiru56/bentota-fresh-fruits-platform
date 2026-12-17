-- Base: staff logins, sessions, password-reset tokens, daily counters.
-- The API checks every permission itself (no Row Level Security).

-- ---------------------------------------------------------------------------
-- updated_at trigger
-- ---------------------------------------------------------------------------
create or replace function set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Staff. Sign-ups are off: an Admin adds staff with a temporary password.
--   admin   = everything
--   manager = products, categories, photos, orders, messages
-- ---------------------------------------------------------------------------
create type staff_role as enum ('admin', 'manager');

create table users (
  id            uuid primary key default gen_random_uuid(),
  email         text not null unique check (email = lower(email) and position('@' in email) > 1),
  name          text not null default '' check (char_length(name) <= 80),
  role          staff_role not null default 'manager',
  password_hash text not null,
  last_login_at timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create trigger users_updated_at
  before update on users
  for each row execute function set_updated_at();

-- A login session. Only a SHA-256 hash of the token is stored, so a copy of
-- the database can't be used to log in.
create table sessions (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references users (id) on delete cascade,
  token_hash   text not null unique,
  user_agent   text,
  created_at   timestamptz not null default now(),
  last_used_at timestamptz not null default now(),
  expires_at   timestamptz not null
);

create index sessions_user_idx on sessions (user_id);
create index sessions_expires_idx on sessions (expires_at);

-- One-time links (password reset). Hashed like sessions.
create table auth_tokens (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references users (id) on delete cascade,
  purpose    text not null check (purpose in ('password-reset')),
  token_hash text not null unique,
  expires_at timestamptz not null,
  used_at    timestamptz,
  created_at timestamptz not null default now()
);

create index auth_tokens_user_idx on auth_tokens (user_id);

-- ---------------------------------------------------------------------------
-- Daily running numbers in Sri Lanka time (order numbers, message refs).
-- ---------------------------------------------------------------------------
create table daily_counters (
  scope   text not null,
  day     date not null,
  last_no integer not null,
  primary key (scope, day)
);

create or replace function next_daily_number(p_scope text)
returns integer
language plpgsql
as $$
declare
  v_day date := (now() at time zone 'Asia/Colombo')::date;
  v_no  integer;
begin
  insert into daily_counters as c (scope, day, last_no)
  values (p_scope, v_day, 1)
  on conflict (scope, day) do update set last_no = c.last_no + 1
  returning c.last_no into v_no;
  return v_no;
end;
$$;

-- e.g. BFF-261128-0042
create or replace function next_order_no(p_prefix text default 'BFF')
returns text
language sql
as $$
  select p_prefix || '-'
    || to_char((now() at time zone 'Asia/Colombo')::date, 'YYMMDD') || '-'
    || lpad(next_daily_number('order')::text, 4, '0');
$$;

-- e.g. MSG-261128-007
create or replace function next_message_ref()
returns text
language sql
as $$
  select 'MSG-'
    || to_char((now() at time zone 'Asia/Colombo')::date, 'YYMMDD') || '-'
    || lpad(next_daily_number('message')::text, 3, '0');
$$;
