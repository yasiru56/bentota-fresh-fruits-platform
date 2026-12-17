-- Placing and updating orders. Both run in one transaction each.

-- ---------------------------------------------------------------------------
-- create_order: called by the API after it has checked the input and worked
-- out every price itself.
--   * same idempotency key → return the existing order (no double orders)
--   * lock counted packs, check stock, reduce it
--   * order number from the daily counter (Sri Lanka date)
--   * insert order, items and the first status
-- Raises 'OUT_OF_STOCK:<pack id>' when a counted pack has too few left.
-- ---------------------------------------------------------------------------
create or replace function create_order(p jsonb)
returns table (order_no text, access_token text, created boolean)
language plpgsql
as $$
declare
  v_existing record;
  v_item     jsonb;
  v_pack     record;
  v_order_id uuid;
  v_order_no text;
begin
  select o.order_no, o.access_token into v_existing
  from orders o
  where o.idempotency_key = p ->> 'idempotency_key';
  if found then
    return query select v_existing.order_no, v_existing.access_token, false;
    return;
  end if;

  -- Stock: lock counted packs in a stable order to avoid deadlocks.
  for v_item in
    select value from jsonb_array_elements(p -> 'items') order by value ->> 'pack_id'
  loop
    select pp.id, pp.track_stock, pp.stock_qty into v_pack
    from product_packs pp
    where pp.id = (v_item ->> 'pack_id')::uuid
    for update;

    if not found then
      raise exception 'OUT_OF_STOCK:%', v_item ->> 'pack_id';
    end if;
    if v_pack.track_stock then
      if v_pack.stock_qty < (v_item ->> 'quantity')::integer then
        raise exception 'OUT_OF_STOCK:%', v_pack.id;
      end if;
      update product_packs
      set stock_qty = stock_qty - (v_item ->> 'quantity')::integer
      where id = v_pack.id;
    end if;
  end loop;

  v_order_no := next_order_no(coalesce(p ->> 'prefix', 'BFF'));

  insert into orders (
    order_no, idempotency_key, customer_name, customer_phone, customer_email,
    fulfilment_method, fulfilment_date, zone_id, zone_name, address, landmark,
    slot_id, slot_label, pickup_time,
    gift_recipient_name, gift_recipient_phone, gift_message,
    subtotal, discount, delivery_fee, total, payment_method, notes, is_sample
  ) values (
    v_order_no,
    p ->> 'idempotency_key',
    p ->> 'customer_name',
    p ->> 'customer_phone',
    nullif(p ->> 'customer_email', ''),
    (p ->> 'fulfilment_method')::fulfilment_method,
    (p ->> 'fulfilment_date')::date,
    nullif(p ->> 'zone_id', '')::uuid,
    nullif(p ->> 'zone_name', ''),
    nullif(p ->> 'address', ''),
    nullif(p ->> 'landmark', ''),
    nullif(p ->> 'slot_id', '')::uuid,
    nullif(p ->> 'slot_label', ''),
    nullif(p ->> 'pickup_time', '')::time,
    nullif(p ->> 'gift_recipient_name', ''),
    nullif(p ->> 'gift_recipient_phone', ''),
    nullif(p ->> 'gift_message', ''),
    (p ->> 'subtotal')::integer,
    coalesce((p ->> 'discount')::integer, 0),
    (p ->> 'delivery_fee')::integer,
    (p ->> 'total')::integer,
    (p ->> 'payment_method')::payment_method,
    nullif(p ->> 'notes', ''),
    coalesce((p ->> 'is_sample')::boolean, false)
  )
  returning id into v_order_id;

  insert into order_items (order_id, kind, ref_id, pack_id, name, pack_label, unit_price, quantity, line_total)
  select
    v_order_id,
    'product',
    (i ->> 'product_id')::uuid,
    (i ->> 'pack_id')::uuid,
    i ->> 'name',
    i ->> 'pack_label',
    (i ->> 'unit_price')::integer,
    (i ->> 'quantity')::integer,
    (i ->> 'line_total')::integer
  from jsonb_array_elements(p -> 'items') as i;

  insert into order_status_history (order_id, status, note)
  values (v_order_id, 'placed', 'Order placed on the website');

  return query select o.order_no, o.access_token, true from orders o where o.id = v_order_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- update_order_status: staff change an order's status with a note. The API
-- checks the staff member first. Cancelling puts counted stock back;
-- un-cancelling is not allowed (place a new order instead).
-- ---------------------------------------------------------------------------
create or replace function update_order_status(
  p_order_id uuid,
  p_status   order_status,
  p_by_user  uuid,
  p_note     text default null
)
returns void
language plpgsql
as $$
declare
  v_current order_status;
begin
  select status into v_current from orders where id = p_order_id for update;
  if not found then
    raise exception 'NOT_FOUND';
  end if;
  if v_current = p_status then
    return;
  end if;
  if v_current = 'cancelled' then
    raise exception 'ORDER_CANCELLED';
  end if;

  update orders set status = p_status where id = p_order_id;
  insert into order_status_history (order_id, status, by_user, note)
  values (p_order_id, p_status, p_by_user, nullif(trim(p_note), ''));

  if p_status = 'cancelled' then
    update product_packs pp
    set stock_qty = pp.stock_qty + oi.quantity
    from order_items oi
    where oi.order_id = p_order_id and oi.pack_id = pp.id and pp.track_stock;
  end if;
end;
$$;
