-- 8/11 تقرير المبيعات (day | branch | employee | payment)
create or replace function public.report_sales(
  p_from timestamptz, p_to timestamptz, p_branch uuid default null,
  p_employee uuid default null, p_group text default 'day')
returns table(bucket text, orders bigint, revenue numeric, discounts numeric, tax numeric, cost numeric, profit numeric)
language plpgsql stable security definer set search_path = public as $$
declare e employees;
begin
  e := pos_emp();
  if e.id is null or e.role = 'cashier' then raise exception 'forbidden'; end if;
  if e.role = 'branch_manager' then p_branch := e.branch_id; end if;
  return query
  with b as (select s.*, coalesce((select sum(i.unit_cost * i.quantity) from sale_items i where i.sale_id = s.id), 0) as c
    from sales s where s.status = 'completed' and s.created_at >= p_from and s.created_at < p_to
      and (p_branch is null or s.branch_id = p_branch) and (p_employee is null or s.employee_id = p_employee))
  select case p_group
      when 'branch' then (select x.name from branches x where x.id = b.branch_id)
      when 'employee' then coalesce((select x.full_name from employees x where x.id = b.employee_id), '—')
      when 'payment' then b.payment_method::text
      else to_char(b.created_at at time zone 'Africa/Algiers', 'YYYY-MM-DD') end as k,
    count(*), sum(b.total), sum(b.discount_amount + b.points_discount), sum(b.tax_amount),
    sum(b.c), sum(b.total - b.tax_amount - b.c)
  from b group by k order by k;
end $$;
