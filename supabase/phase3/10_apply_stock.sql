-- 10/27 حركة المخزون لا تعمل إلا على منتج وفرع يخصّان المتجر نفسه
create or replace function public._apply_stock(
  p_product uuid, p_branch uuid, p_change numeric, p_type stock_log_type,
  p_employee uuid, p_sale uuid, p_related uuid, p_note text
) returns numeric
language plpgsql security definer set search_path = public, extensions as $$
declare v_after numeric;
begin
  if not exists (select 1 from products where id = p_product and user_id = auth.uid())
     or not exists (select 1 from branches where id = p_branch and user_id = auth.uid()) then
    raise exception 'forbidden_tenant';
  end if;
  insert into inventory (product_id, branch_id, quantity) values (p_product, p_branch, p_change)
  on conflict (product_id, branch_id)
  do update set quantity = inventory.quantity + excluded.quantity, updated_at = now()
  returning quantity into v_after;
  insert into inventory_logs (product_id, branch_id, related_branch_id, employee_id, type, quantity_change, quantity_after, sale_id, note)
  values (p_product, p_branch, p_related, p_employee, p_type, p_change, v_after, p_sale, p_note);
  return v_after;
end $$;
