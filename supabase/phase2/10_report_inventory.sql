-- 10/11 تقييم المخزون (بالتكلفة وبسعر البيع)
create or replace function public.report_inventory(p_branch uuid default null)
returns table(branch text, product text, qty numeric, cost_value numeric, retail_value numeric, low boolean)
language plpgsql stable security definer set search_path = public as $$
declare e employees;
begin
  e := pos_emp();
  if e.id is null or e.role = 'cashier' then raise exception 'forbidden'; end if;
  if e.role = 'branch_manager' then p_branch := e.branch_id; end if;
  return query
  select b.name, p.name, v.quantity, v.quantity * p.cost, v.quantity * p.price,
         v.quantity <= v.low_stock_threshold
  from inventory v join products p on p.id = v.product_id join branches b on b.id = v.branch_id
  where p.is_active and (p_branch is null or v.branch_id = p_branch)
  order by b.name, p.name;
end $$;
