-- 7/15 استرجاع صنف واحد: يعيد الكمية للمخزون (والمكوّنات للمركّب) ويسجّل المبلغ
create or replace function public._return_line(p_sale uuid, p_ret uuid, p_factor numeric, p_branch uuid, p_item jsonb, p_emp uuid)
returns numeric language plpgsql security definer set search_path = public, extensions as $$
declare si sale_items%rowtype; pr products%rowtype; ing record; v_q numeric := (p_item->>'quantity')::numeric; v_line numeric;
begin
  select * into si from sale_items where id = (p_item->>'sale_item_id')::uuid and sale_id = p_sale and user_id = auth.uid() for update;
  if not found or v_q <= 0 or v_q > si.quantity - si.returned_qty then raise exception 'invalid_quantity'; end if;
  select * into pr from products where id = si.product_id and user_id = auth.uid();
  if found and pr.is_composite then
    for ing in select ingredient_id, quantity from recipes where product_id = pr.id loop
      perform _apply_stock(ing.ingredient_id, p_branch, ing.quantity * v_q, 'return', p_emp, p_sale, null, 'مرتجع');
    end loop;
  elsif found and pr.track_stock then
    perform _apply_stock(pr.id, p_branch, v_q, 'return', p_emp, p_sale, null, 'مرتجع');
  end if;
  v_line := round(si.line_total * v_q / si.quantity * p_factor, 2);
  update sale_items set returned_qty = returned_qty + v_q where id = si.id;
  insert into sale_return_items (return_id, sale_item_id, product_id, quantity, amount) values (p_ret, si.id, si.product_id, v_q, v_line);
  return v_line;
end $$;
