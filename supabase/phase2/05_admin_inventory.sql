-- 5/11 تعديل المخزون (استلام/تلف/تعديل/جرد) وحد التنبيه
create or replace function public.admin_inventory(
  p_product uuid, p_branch uuid, p_type stock_log_type, p_qty numeric,
  p_note text default null, p_threshold numeric default null)
returns numeric language plpgsql security definer set search_path = public, extensions as $$
declare e employees; v numeric;
begin
  e := pos_emp();
  if e.id is null or e.role = 'cashier' then raise exception 'forbidden'; end if;
  if e.role = 'branch_manager' and e.branch_id is distinct from p_branch then raise exception 'forbidden_branch'; end if;
  if p_qty is not null then
    v := adjust_inventory(p_product, p_branch, p_type, p_qty, e.id, p_note);
  end if;
  if p_threshold is not null then
    insert into inventory (product_id, branch_id, low_stock_threshold) values (p_product, p_branch, p_threshold)
    on conflict (product_id, branch_id) do update set low_stock_threshold = p_threshold;
  end if;
  return v;
end $$;
