-- 3/3 ملخص المبيعات والمرتجعات: كل الفواتير، الفعلية، المسترجعة (كليًا/جزئيًا) وتوزيع الدفع لكلٍّ منها
create or replace function public.report_sales_summary(
  p_from timestamptz, p_to timestamptz, p_branch uuid default null, p_employee uuid default null)
returns jsonb language plpgsql stable security invoker set search_path = public as $$
declare e employees; begin
  e := pos_emp();
  if e.id is null or e.role = 'cashier' then raise exception 'forbidden'; end if;
  if e.role = 'branch_manager' then p_branch := e.branch_id; end if;
  return (
    with b as (select s.payment_method, s.status, s.total, case when s.status = 'refunded' then s.total else s.refunded_amount end as ret
      from sales s where s.status in ('completed', 'refunded') and s.created_at >= p_from and s.created_at < p_to
        and (p_branch is null or s.branch_id = p_branch) and (p_employee is null or s.employee_id = p_employee)),
    m as (select payment_method::text as method, count(*) as all_count, sum(total) as all_value,
        count(*) filter (where status = 'completed') as sales_count,
        coalesce(sum(total - ret) filter (where status = 'completed'), 0) as sales_value,
        count(*) filter (where status = 'refunded') as full_count,
        coalesce(sum(ret) filter (where status = 'refunded'), 0) as full_value,
        count(*) filter (where status = 'completed' and ret > 0) as partial_count,
        coalesce(sum(ret) filter (where status = 'completed'), 0) as partial_value
      from b group by payment_method)
    select jsonb_build_object('methods', coalesce(jsonb_agg(to_jsonb(m) order by m.all_value desc), '[]'::jsonb),
      'gross', coalesce(sum(all_value), 0), 'invoices_total', coalesce(sum(all_count), 0),
      'invoices_net', coalesce(sum(sales_count), 0), 'invoices_refunded', coalesce(sum(full_count), 0),
      'invoices_partial', coalesce(sum(partial_count), 0), 'returns_full', coalesce(sum(full_value), 0),
      'returns_partial', coalesce(sum(partial_value), 0))
    from m);
end $$;
revoke execute on function public.report_sales_summary(timestamptz, timestamptz, uuid, uuid) from public, anon;
grant execute on function public.report_sales_summary(timestamptz, timestamptz, uuid, uuid) to authenticated;
