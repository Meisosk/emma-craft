-- The definition of the submit_order_request function. Paste it into
-- Database > Functions > submit_order_request > Edit in Supabase, after running
-- product-sizes.sql. Each item is priced by its size.
declare
  v_items jsonb;
  v_total numeric(10, 2);
  v_row public.order_requests;
begin
  if jsonb_typeof(p_items) <> 'array'
    or jsonb_array_length(p_items) = 0
    or jsonb_array_length(p_items) > 50 then
    raise exception 'invalid_items';
  end if;

  select
    coalesce(jsonb_agg(jsonb_build_object(
      'product_id', p.id,
      'name', p.name,
      'size', nullif(o.size, ''),
      'price', o.price,
      'quantity', q.quantity,
      'line_total', round(o.price * q.quantity, 2)
    ) order by q.ord), '[]'::jsonb),
    coalesce(sum(round(o.price * q.quantity, 2)), 0)
  into v_items, v_total
  from (
    select
      e ->> 'product_id' as product_id,
      e ->> 'size' as size,
      least(greatest((e ->> 'quantity')::int, 1), 99) as quantity,
      ord
    from jsonb_array_elements(p_items) with ordinality as t(e, ord)
  ) q
  join public.products p
    on p.id::text = q.product_id
   and p.is_active
  -- Products saved before sizes existed use their old size and price.
  cross join lateral jsonb_to_recordset(coalesce(
    p.sizes,
    jsonb_build_array(jsonb_build_object('size', p.size, 'price', p.price))
  )) as o(size text, price numeric)
  where o.size = q.size
     or p.sizes is null
     or jsonb_array_length(p.sizes) = 1;

  if jsonb_array_length(v_items) = 0 then
    raise exception 'no_available_items';
  end if;

  insert into public.order_requests
    (customer_name, customer_email, customer_phone, note, items, total)
  values (
    trim(p_name),
    trim(p_email),
    nullif(trim(p_phone), ''),
    nullif(trim(p_note), ''),
    v_items,
    v_total
  )
  returning * into v_row;

  return jsonb_build_object(
    'id', v_row.id,
    'items', v_row.items,
    'total', v_row.total,
    'created_at', v_row.created_at
  );
end;
