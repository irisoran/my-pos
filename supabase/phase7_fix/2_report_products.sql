-- 2/3 تقرير المنتجات: يستثني المسترجعة كليًا ويخصم الكميات المرتجعة
create or replace function public.report_products(
  p_from timestamptz, p_to timestamptz, p_branch uuid default null)
returns table(product text, qty numeric, revenue numeric, cost numeric, profit numeric)
language plpgsql stable security invoker set search_path = public as $$
declare e employees;
begin
  e := pos_emp();
  if e.id is null or e.role = 'cashier' then raise exception 'forbidden'; end if;
  if e.role = 'branch_manager' then p_branch := e.branch_id; end if;
  return query
  select i.product_name, sum(i.quantity - i.returned_qty), sum(i.line_total * (i.quantity - i.returned_qty) / i.quantity),
         sum(i.unit_cost * (i.quantity - i.returned_qty)),
         sum((i.line_total / i.quantity - i.unit_cost) * (i.quantity - i.returned_qty))
  from sale_items i join sales s on s.id = i.sale_id
  where s.status = 'completed' and s.created_at >= p_from and s.created_at < p_to
    and (p_branch is null or s.branch_id = p_branch)
  group by i.product_name order by 3 desc;
end $$;
