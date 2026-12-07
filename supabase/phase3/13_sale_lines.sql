-- 13/27 إدراج أصناف الفاتورة + خصم المخزون والمكوّنات
create or replace function public._sale_lines(p_sale jsonb, p_id uuid, p_branch uuid, p_emp uuid)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare it jsonb; pr products%rowtype; ing record; v_q numeric; v_p numeric; v_cost numeric;
begin
  for it in select * from jsonb_array_elements(p_sale->'items') loop
    select * into pr from products where id = (it->>'product_id')::uuid and user_id = auth.uid();
    if not found then raise exception 'product_not_found'; end if;
    v_q := (it->>'quantity')::numeric; v_p := (it->>'unit_price')::numeric;
    if pr.is_composite then
      select coalesce(sum(i.cost * rc.quantity), 0) into v_cost
        from recipes rc join products i on i.id = rc.ingredient_id where rc.product_id = pr.id;
    else v_cost := pr.cost; end if;
    insert into sale_items (sale_id, product_id, product_name, quantity, unit_price, unit_cost, line_total)
    values (p_id, pr.id, pr.name, v_q, v_p, v_cost, round(v_q * v_p, 2));
    if pr.is_composite then
      for ing in select ingredient_id, quantity from recipes where product_id = pr.id loop
        perform _apply_stock(ing.ingredient_id, p_branch, -(ing.quantity * v_q), 'sale', p_emp, p_id, null, null);
      end loop;
    elsif pr.track_stock then
      perform _apply_stock(pr.id, p_branch, -v_q, 'sale', p_emp, p_id, null, null);
    end if;
  end loop;
end $$;
